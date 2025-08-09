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

    // Helpers
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

    async function faceSwapWithRetry(avatar: any, attempt = 1): Promise<any> {
      const maxAttempts = 4
      try {
        console.log(`Face swapping ${avatar.name} (attempt ${attempt}/${maxAttempts})`)

        // Call Replicate face swap API
        const output = await replicate.run(
          "codeplugtech/face-swap:278a81e7ebb22db98bcba54de985d22cc1abeead2754eb1f2af717247be69b34",
          {
            input: {
              swap_image: uploadedImageUrl,    // original child photo (face to swap in)
              input_image: avatar.imageUrl     // avatar AI image (base)
            }
          }
        )

        return {
          id: avatar.id,
          name: avatar.name,
          category: avatar.category,
          avatarImage: avatar.imageUrl,
          swappedImage: Array.isArray(output) ? output[0] : output
        }
      } catch (error: any) {
        const status = error?.response?.status
        const retryAfterHeader = error?.response?.headers?.get?.('retry-after')
        const retryAfter = retryAfterHeader ? (parseInt(retryAfterHeader) || 0) : 0

        if (status === 429 && attempt < maxAttempts) {
          const backoff = Math.max(retryAfter, 3) // seconds
          console.log(`🔄 Rate limited for ${avatar.name}. Waiting ${backoff}s before retry ${attempt + 1}`)
          await sleep(backoff * 1000)
          return faceSwapWithRetry(avatar, attempt + 1)
        }

        console.error(`Error face swapping ${avatar.name}:`, error)
        return {
          id: avatar.id,
          name: avatar.name,
          category: avatar.category,
          avatarImage: avatar.imageUrl,
          swappedImage: null,
          error: error?.message || 'Unknown error'
        }
      }
    }

    // Process avatars sequentially to respect rate limits
    const swappedResults: any[] = []
    for (const [index, avatar] of avatars.entries()) {
      if (!avatar?.imageUrl) {
        console.warn(`Skipping ${avatar?.name || 'avatar'} - missing imageUrl`)
        swappedResults.push({
          id: avatar?.id,
          name: avatar?.name,
          category: avatar?.category,
          avatarImage: avatar?.imageUrl ?? null,
          swappedImage: null,
          error: 'Missing avatar imageUrl',
        })
        continue
      }

      const result = await faceSwapWithRetry(avatar)
      swappedResults.push(result)

      // Gentle pacing between requests if there are more to go
      if (index < avatars.length - 1) {
        await sleep(1500)
      }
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