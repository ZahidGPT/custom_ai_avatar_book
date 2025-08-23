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
    const replicateApiKey = Deno.env.get('REPLICATE_API_KEY')
    console.log('REPLICATE_API_KEY exists:', !!replicateApiKey)
    console.log('REPLICATE_API_KEY length:', replicateApiKey?.length || 0)
    
    if (!replicateApiKey) {
      return new Response(
        JSON.stringify({ error: 'REPLICATE_API_KEY not found in environment' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }
    
    const replicate = new Replicate({
      auth: replicateApiKey,
    })

    // Fetch prompt templates from Supabase based on gender
    const { data: prompts, error: promptError } = await supabase
      .from('custom_avatar_prompts')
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

    // Generate avatars sequentially with rate limiting
    const avatarResults = []
    
    for (let i = 0; i < prompts.length; i++) {
      const promptItem = prompts[i]
      
      try {
        // Inject age into the prompt template
        const dynamicPrompt = promptItem.prompt_text.replace('{age}', age.toString())
        
        console.log(`Generating avatar ${i + 1}/${prompts.length} for ${promptItem.name}`)

        // Call Replicate API
        const output = await replicate.run(
          "black-forest-labs/flux-kontext-pro",
          {
            input: {
              prompt: dynamicPrompt,
              input_image: imageUrl,
              aspect_ratio: "3:4",
              output_format: "jpg",
              guidance_scale: 3.5,
              num_inference_steps: 28,
              strength: 0.8
            }
          }
        )

        const result = {
          id: promptItem.id,
          name: promptItem.name,
          prompt: dynamicPrompt,
          imageUrl: Array.isArray(output) ? output[0] : output,
          category: promptItem.category || 'professional'
        }
        
        avatarResults.push(result)
        console.log(`✅ Successfully generated avatar for ${promptItem.name}`)

        // Add delay between requests to respect rate limits (except for the last one)
        if (i < prompts.length - 1) {
          console.log(`⏱️ Waiting 3 seconds before next request...`)
          await new Promise(resolve => setTimeout(resolve, 3000))
        }

      } catch (error) {
        console.error(`❌ Error generating avatar for ${promptItem.name}:`, error)
        
        // Check if it's a rate limit error
        if (error.message.includes('429') || error.message.includes('throttled')) {
          console.log(`🔄 Rate limited. Waiting 10 seconds before continuing...`)
          await new Promise(resolve => setTimeout(resolve, 10000))
          
          // Retry this request once
          try {
            console.log(`🔄 Retrying ${promptItem.name}...`)
            const output = await replicate.run(
              "black-forest-labs/flux-kontext-pro",
              {
                input: {
                  prompt: promptItem.prompt_text.replace('{age}', age.toString()),
                  input_image: imageUrl,
                  output_format: "jpg",
                  guidance_scale: 3.5,
                  num_inference_steps: 28,
                  strength: 0.8
                }
              }
            )
            
            avatarResults.push({
              id: promptItem.id,
              name: promptItem.name,
              prompt: promptItem.prompt_text.replace('{age}', age.toString()),
              imageUrl: Array.isArray(output) ? output[0] : output,
              category: promptItem.category || 'professional'
            })
            console.log(`✅ Retry successful for ${promptItem.name}`)
          } catch (retryError) {
            console.error(`❌ Retry failed for ${promptItem.name}:`, retryError)
            avatarResults.push({
              id: promptItem.id,
              name: promptItem.name,
              prompt: promptItem.prompt_text,
              imageUrl: null,
              error: retryError.message,
              category: promptItem.category || 'professional'
            })
          }
        } else {
          avatarResults.push({
            id: promptItem.id,
            name: promptItem.name,
            prompt: promptItem.prompt_text,
            imageUrl: null,
            error: error.message,
            category: promptItem.category || 'professional'
          })
        }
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