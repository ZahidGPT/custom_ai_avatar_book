import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import Replicate from "https://esm.sh/replicate@0.25.2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const REPLICATE_API_KEY = Deno.env.get('REPLICATE_API_KEY')
    if (!REPLICATE_API_KEY) {
      throw new Error('REPLICATE_API_KEY is not set')
    }

    const replicate = new Replicate({
      auth: REPLICATE_API_KEY,
    })

    const body = await req.json()
    const { swappedAvatars } = body

    if (!swappedAvatars || !Array.isArray(swappedAvatars)) {
      return new Response(
        JSON.stringify({ error: "swappedAvatars array is required" }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      )
    }

    console.log(`Generating sketches for ${swappedAvatars.length} face-swapped images`)

    const drawingPrompt = `Convert this image into a clean black and white pencil sketch or drawing outline. Preserve the main facial features and clothing details clearly, but remove all colors and shading. Use fine, neat lines for contours and important details, making it look like a hand-drawn outline suitable for coloring or illustration.`

    // Helpers for rate limiting
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

    async function generateSketchWithRetry(item: any, attempt = 1): Promise<any> {
      const maxAttempts = 4

      if (!item.swappedImage) {
        console.log(`Skipping ${item.name} - no swapped image available`)
        return { ...item, sketchImage: null }
      }

      try {
        console.log(`Generating sketch for ${item.name} (attempt ${attempt}/${maxAttempts})`)

        const output = await replicate.run(
          "black-forest-labs/flux-kontext-pro",
          {
            input: {
              prompt: drawingPrompt,
              input_image: item.swappedImage,
              output_format: "jpg"
            }
          }
        )

        console.log(`Generated sketch for ${item.name}:`, output)

        return {
          ...item,
          sketchImage: Array.isArray(output) ? output[0] : output
        }
      } catch (error: any) {
        const status = error?.response?.status
        const retryAfterHeader = error?.response?.headers?.get?.('retry-after')
        const retryAfter = retryAfterHeader ? (parseInt(retryAfterHeader) || 0) : 0

        if (status === 429 && attempt < maxAttempts) {
          const backoff = Math.max(retryAfter, 3) // seconds
          console.log(`🔄 Rate limited for ${item.name}. Waiting ${backoff}s before retry ${attempt + 1}`)
          await sleep(backoff * 1000)
          return generateSketchWithRetry(item, attempt + 1)
        }

        console.error(`Error generating sketch for ${item.name}:`, error)
        return { ...item, sketchImage: null }
      }
    }

    // Process sequentially to avoid hitting rate limits
    const sketchResults: any[] = []
    for (const [index, item] of swappedAvatars.entries()) {
      const result = await generateSketchWithRetry(item)
      sketchResults.push(result)

      // Gentle pacing between requests if there are more to go
      if (index < swappedAvatars.length - 1) {
        await sleep(1500)
      }
    }

    const successfulSketches = sketchResults.filter(item => item.sketchImage)
    console.log(`Generated ${successfulSketches.length} sketches successfully`)

    return new Response(
      JSON.stringify({ 
        sketches: sketchResults,
        message: `Generated ${successfulSketches.length} out of ${swappedAvatars.length} sketches`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error("Error in generate-sketches function:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})