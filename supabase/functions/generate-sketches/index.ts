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
    const REPLICATE_API_KEY = Deno.env.get('REPLICATE_API_TOKEN')
    if (!REPLICATE_API_KEY) {
      throw new Error('REPLICATE_API_TOKEN is not set')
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

    const sketchResults = await Promise.all(
      swappedAvatars.map(async (item) => {
        if (!item.swappedImage) {
          console.log(`Skipping ${item.name} - no swapped image available`)
          return {
            ...item,
            sketchImage: null
          }
        }

        try {
          console.log(`Generating sketch for ${item.name}`)
          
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
        } catch (error) {
          console.error(`Error generating sketch for ${item.name}:`, error)
          return {
            ...item,
            sketchImage: null
          }
        }
      })
    )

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