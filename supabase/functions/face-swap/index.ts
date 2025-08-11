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
    const { avatars, uploadedImageUrl } = await req.json()

    if (!avatars || !uploadedImageUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: avatars and uploadedImageUrl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log(`Face swapping ${avatars.length} avatars`)

    // Initialize Replicate
    const replicate = new Replicate({
      auth: Deno.env.get('REPLICATE_API_KEY'),
    })

    // Face swap each avatar sequentially with retries to respect rate limits
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

    async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 4): Promise<T> {
      let lastError: any
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await fn()
        } catch (error) {
          lastError = error
          const msg = String((error as any)?.message ?? '')
          const is429 =
            (error as any)?.response?.status === 429 ||
            (error as any)?.status === 429 ||
            msg.includes('429') ||
            /throttled|rate limit/i.test(msg)

          const retryAfterMatch = /\"retry_after\":\s*(\d+)/.exec(msg)
          const retryAfterSeconds = retryAfterMatch ? parseInt(retryAfterMatch[1], 10) : 0
          let headerSeconds = 0
          try {
            const h = (error as any)?.response?.headers?.get?.('retry-after')
            headerSeconds = h ? parseInt(h, 10) : 0
          } catch (_) {}

          const backoffMs =
            Math.max(retryAfterSeconds, headerSeconds) * 1000 ||
            1000 * attempt * attempt + Math.floor(Math.random() * 500)

          console.warn(`Face-swap attempt ${attempt} failed${is429 ? ' (429)' : ''}. Retrying in ${backoffMs}ms`)
          await sleep(backoffMs)
        }
      }
      throw lastError
    }

    const swappedResults: any[] = []
    for (const avatar of avatars) {
      try {
        console.log(`Face swapping ${avatar.name} with original photo`)

        const output = await runWithRetry(() =>
          replicate.run(
            "cdingram/face-swap:d1d6ea8c8be89d664a07a457526f7128109dee7030fdac424788d762c71ed111",
            {
              input: {
                swap_image: uploadedImageUrl, // original child photo (face to swap in)
                input_image: avatar.imageUrl, // avatar AI image (base)
              },
            }
          )
        )

        const swappedUrl = Array.isArray(output)
          ? output[0]
          : (typeof output === 'object' &&
              output !== null &&
              'url' in (output as any) &&
              typeof (output as any).url === 'function'
              ? (output as any).url()
              : output)

        swappedResults.push({
          id: avatar.id,
          name: avatar.name,
          category: avatar.category,
          avatarImage: avatar.imageUrl,
          swappedImage: swappedUrl,
        })
      } catch (error: any) {
        console.error(`Error face swapping ${avatar.name}:`, error)
        swappedResults.push({
          id: avatar.id,
          name: avatar.name,
          category: avatar.category,
          avatarImage: avatar.imageUrl,
          swappedImage: null,
          error: error?.message ?? 'Unknown error',
        })
      }

      // Small pacing between requests to be gentle with the API
      await sleep(800)
    }
    
    console.log(`Face swapped ${swappedResults.length} avatars`)

    return new Response(
      JSON.stringify({ 
        success: true,
        swappedAvatars: swappedResults,
        total: swappedResults.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in face-swap function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})