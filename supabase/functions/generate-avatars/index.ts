import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Replicate from "https://esm.sh/replicate@0.25.2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { age, gender, imageUrl } = await req.json()

    if (!age || !gender || !imageUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: age, gender, imageUrl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log(`Generating avatars for ${gender}, age ${age}`)

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Initialize Replicate
    const replicate = new Replicate({
      auth: Deno.env.get('REPLICATE_API_KEY'),
    })

    // Fetch prompt templates from Supabase based on gender
    const { data: prompts, error: promptError } = await supabase
      .from('avatar_prompts')
      .select('*')
      .eq('gender', gender)
      .limit(10)

    if (promptError) {
      console.error('Error fetching prompts:', promptError)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch prompt templates' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    if (!prompts || prompts.length === 0) {
      return new Response(
        JSON.stringify({ error: `No prompt templates found for gender: ${gender}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      )
    }

    console.log(`Found ${prompts.length} prompt templates`)

    // Helpers
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

    async function generateAvatarWithRetry(promptItem: any, attempt = 1): Promise<any> {
      const maxAttempts = 4
      try {
        // Inject age into the prompt template
        const dynamicPrompt = promptItem.prompt_text.replace('{age}', age.toString())
        
        console.log(`Generating avatar for ${promptItem.name} (attempt ${attempt}/${maxAttempts}) with prompt: ${dynamicPrompt}`)

        // Call Replicate API
        const output = await replicate.run(
          "black-forest-labs/flux-kontext-pro",
          {
            input: {
              prompt: dynamicPrompt,
              input_image: imageUrl,
              output_format: "jpg",
              guidance_scale: 3.5,
              num_inference_steps: 28,
              strength: 0.8
            }
          }
        )

        return {
          id: promptItem.id,
          name: promptItem.name,
          prompt: dynamicPrompt,
          imageUrl: Array.isArray(output) ? output[0] : output,
          category: promptItem.category || 'professional'
        }
      } catch (error: any) {
        const status = error?.response?.status
        const retryAfterHeader = error?.response?.headers?.get?.('retry-after')
        const retryAfter = retryAfterHeader ? (parseInt(retryAfterHeader) || 0) : 0

        if (status === 429 && attempt < maxAttempts) {
          const backoff = Math.max(retryAfter, 3) // seconds
          console.log(`🔄 Rate limited for ${promptItem.name}. Waiting ${backoff}s before retry ${attempt + 1}`)
          await sleep(backoff * 1000)
          return generateAvatarWithRetry(promptItem, attempt + 1)
        }

        console.error(`Error generating avatar for ${promptItem.name}:`, error)
        return {
          id: promptItem.id,
          name: promptItem.name,
          prompt: promptItem.prompt_text,
          imageUrl: null,
          error: error?.message || 'Unknown error',
          category: promptItem.category || 'professional'
        }
      }
    }

    // Process prompts sequentially to avoid hitting rate limits
    const avatarResults: any[] = []
    for (const [index, promptItem] of prompts.entries()) {
      const result = await generateAvatarWithRetry(promptItem)
      avatarResults.push(result)

      // Gentle pacing between requests if there are more to go
      if (index < prompts.length - 1) {
        await sleep(1500)
      }
    }
    
    console.log(`Generated ${avatarResults.length} avatars`)

    return new Response(
      JSON.stringify({ 
        success: true,
        avatars: avatarResults,
        total: avatarResults.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in generate-avatars function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})