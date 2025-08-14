import React, { useState, useCallback, useEffect } from "react";
import { StepWizard } from "@/components/StepWizard";
import { MagicButton } from "@/components/ui/magic-button";
import { Card, CardContent } from "@/components/ui/card";
import { Upload as UploadIcon, Check, X, Camera, Sun, Sparkles, ArrowLeft, Loader2, Download } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import JSZip from "jszip";

export const Upload: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { bookType, gender, age } = location.state || {};
  
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedAvatars, setGeneratedAvatars] = useState<any[]>([]);
  const [isSwapping, setIsSwapping] = useState(false);
  const [swappedAvatars, setSwappedAvatars] = useState<any[]>([]);
  const [isGeneratingSketches, setIsGeneratingSketches] = useState(false);
  const [sketchAvatars, setSketchAvatars] = useState<any[]>([]);
  const [isCreatingZip, setIsCreatingZip] = useState(false);

  // Debug useEffect to monitor state changes
  useEffect(() => {
    console.log('🎭 swappedAvatars state changed:', {
      length: swappedAvatars.length,
      items: swappedAvatars.map(item => ({
        name: item.name,
        id: item.id,
        success: item.success,
        hasSwappedImage: !!item.swappedImage
      }))
    });
  }, [swappedAvatars]);

  // Debug useEffect to monitor generatedAvatars state changes
  useEffect(() => {
    console.log('🎭 generatedAvatars state changed:', {
      length: generatedAvatars.length,
      items: generatedAvatars.map(item => ({
        name: item.name,
        id: item.id,
        hasImageUrl: !!item.imageUrl
      }))
    });
  }, [generatedAvatars]);

  const handleImageUpload = useCallback((file: File) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files[0]) {
      handleImageUpload(files[0]);
    }
  }, [handleImageUpload]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files[0]) {
      handleImageUpload(files[0]);
    }
  }, [handleImageUpload]);

  const handleFaceSwap = async (avatars: any[]) => {
    if (!uploadedImage || !avatars.length) {
      toast.error("Missing uploaded image or avatars for face swapping");
      return;
    }

    // Prevent multiple simultaneous calls
    if (isSwapping) {
      toast.error("Face swap already in progress. Please wait...");
      return;
    }

    setIsSwapping(true);
    setSwappedAvatars([]);

    try {
      // Show initial progress message
      toast.info(`🎭 Starting face swap queue for ${avatars.length} avatars. This may take a few minutes...`);

      const { data, error } = await supabase.functions.invoke('face-swap', {
        body: {
          avatars,
          uploadedImageUrl: uploadedImage
        }
      });

      console.log('🎭 Raw Supabase response:', { data, error });
      console.log('🎭 Response type check:', {
        dataType: typeof data,
        errorType: typeof error,
        hasData: !!data,
        hasError: !!error
      });

      if (error) {
        console.error('🎭 Face swap error:', error);
        console.error('🎭 Error details:', {
          message: error.message,
          status: error.status,
          response: error.response
        });
        toast.error('Failed to create face swapped images. Please try again.');
        return;
      }

      if (data?.swappedAvatars) {
        console.log('🎭 Face swap response:', data);
        console.log('🎭 Generated avatars (current state):', generatedAvatars);
        console.log('🎭 Swapped avatars:', data.swappedAvatars);
        console.log('🎭 First swapped avatar sample:', data.swappedAvatars[0]);
        console.log('🎭 Data structure check:', {
          hasData: !!data,
          hasSwappedAvatars: !!data.swappedAvatars,
          swappedAvatarsLength: data.swappedAvatars?.length,
          dataKeys: Object.keys(data || {})
        });
        
        // Log successful swaps specifically
        const successfulSwaps = data.swappedAvatars.filter((a: any) => a.success);
        console.log('🎭 Successful swaps found:', successfulSwaps.length);
        successfulSwaps.forEach((swap, index) => {
          console.log(`🎭 Successful swap ${index + 1}:`, {
            name: swap.name,
            id: swap.id,
            hasSwappedImage: !!swap.swappedImage,
            swappedImageUrl: swap.swappedImage
          });
        });
        
        setSwappedAvatars(data.swappedAvatars);
        
        // Show detailed results
        const successful = data.successful || data.swappedAvatars.filter((a: any) => a.success).length;
        const failed = data.swappedAvatars.length - successful;
        
        if (failed > 0) {
          toast.success(`🎭 Face swap completed! ${successful} successful, ${failed} failed. Starting sketch generation...`);
        } else {
          toast.success(`🎭 Successfully created ${successful} face-swapped images! Starting sketch generation...`);
        }
        
        // Automatically start sketch generation after face swap completion
        const successfulSwapsForSketch = data.swappedAvatars.filter((a: any) => a.success && a.swappedImage);
        console.log('🎭 Successful swaps for sketch generation:', successfulSwapsForSketch);
        
        if (successfulSwapsForSketch.length > 0) {
          setTimeout(() => {
            handleGenerateSketches(successfulSwapsForSketch);
          }, 1000); // Small delay to show the success message
        }
      } else {
        console.error('🎭 No swappedAvatars in response:', data);
        toast.error('Face swap response missing data. Please try again.');
      }
    } catch (invokeError) {
      console.error('🎭 Function invocation error:', invokeError);
      console.error('🎭 Error type:', typeof invokeError);
      console.error('🎭 Error message:', invokeError.message);
      console.error('🎭 Error stack:', invokeError.stack);
      toast.error('Failed to invoke face swap function. Please try again.');
    } finally {
      setIsSwapping(false);
    }
  };

  const handleGenerateAvatars = async () => {
    if (!uploadedImage || !gender || !age) {
      toast.error("Please upload an image and ensure gender and age are selected");
      return;
    }

    setIsGenerating(true);
    // Don't clear generatedAvatars here - only clear swapped and sketch states
    setSwappedAvatars([]);
    setSketchAvatars([]);

    try {
      const { data, error } = await supabase.functions.invoke('generate-avatars', {
        body: {
          age,
          gender,
          imageUrl: uploadedImage
        }
      });

      if (error) {
        console.error('Error generating avatars:', error);
        toast.error('Failed to generate avatars. Please try again.');
        return;
      }

      if (data?.avatars) {
        setGeneratedAvatars(data.avatars);
        toast.success(`Generated ${data.avatars.length} magical avatars! Starting face swap process...`);
        
        // Automatically start face swap after avatar generation
        setTimeout(() => {
          handleFaceSwap(data.avatars);
        }, 1000); // Small delay to show the success message
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSketches = async (swappedImages: any[]) => {
    if (!swappedImages.length) {
      toast.error("No face-swapped images available for sketch generation");
      return;
    }

    setIsGeneratingSketches(true);
    setSketchAvatars([]);

    try {
      const { data, error } = await supabase.functions.invoke('generate-sketches', {
        body: {
          swappedAvatars: swappedImages
        }
      });

      if (error) {
        console.error('Error generating sketches:', error);
        toast.error('Failed to generate coloring page sketches. Please try again.');
        return;
      }

      if (data?.sketches) {
        setSketchAvatars(data.sketches);
        const successfulSketches = data.successful || data.sketches.filter((item: any) => item.success).length;
        const failed = data.sketches.length - successfulSketches;
        
        if (failed > 0) {
          toast.success(`🎨 Sketch generation completed! ${successfulSketches} successful, ${failed} failed.`);
        } else {
          toast.success(`🎨 Successfully created ${successfulSketches} coloring page sketches!`);
        }
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsGeneratingSketches(false);
    }
  };

  // Function to download both sketch and face-swapped images in a ZIP file
  const handleDownloadAllImages = async () => {
    if (!swappedAvatars.length && !sketchAvatars.length) {
      toast.error("No images available for download");
      return;
    }

    setIsCreatingZip(true);

    try {
      toast.info("📦 Creating ZIP file with all images...");
      
      const zip = new JSZip();
      const faceSwappedFolder = zip.folder("face-swapped-images");
      const sketchFolder = zip.folder("coloring-page-sketches");
      
      let totalImages = 0;
      let processedImages = 0;

      // Add face-swapped images
      if (swappedAvatars.length > 0) {
        for (const item of swappedAvatars) {
          if (item.swappedImage) {
            try {
              const response = await fetch(item.swappedImage);
              const blob = await response.blob();
              const fileName = `face-swapped-${item.name || 'avatar'}.jpg`;
              faceSwappedFolder?.file(fileName, blob);
              totalImages++;
              processedImages++;
              
              // Update progress
              if (processedImages % 2 === 0) {
                toast.info(`📦 Processing images... ${processedImages}/${totalImages}`);
              }
            } catch (error) {
              console.error(`Failed to add face-swapped image for ${item.name}:`, error);
            }
          }
        }
      }

      // Add sketch images
      if (sketchAvatars.length > 0) {
        for (const item of sketchAvatars) {
          if (item.sketchImage) {
            try {
              const response = await fetch(item.sketchImage);
              const blob = await response.blob();
              const fileName = `coloring-page-${item.name || 'avatar'}.jpg`;
              sketchFolder?.file(fileName, blob);
              totalImages++;
              processedImages++;
              
              // Update progress
              if (processedImages % 2 === 0) {
                toast.info(`📦 Processing images... ${processedImages}/${totalImages}`);
              }
            } catch (error) {
              console.error(`Failed to add sketch image for ${item.name}:`, error);
            }
          }
        }
      }

      if (totalImages === 0) {
        toast.error("No images found to download");
        return;
      }

      toast.info("📦 Generating ZIP file...");

      // Generate and download ZIP file
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = window.URL.createObjectURL(zipBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `career-avatars-collection-${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up the blob URL
      window.URL.revokeObjectURL(url);
      
      toast.success(`📦 Downloaded ${totalImages} images in ZIP file!`);
    } catch (error) {
      console.error('Download failed:', error);
      toast.error('Failed to create ZIP file. Please try again.');
    } finally {
      setIsCreatingZip(false);
    }
  };

  const uploadTips = [
    { icon: Camera, text: "Clear Face", valid: true, description: "Face should be clearly visible" },
    { icon: Sun, text: "Bright Lighting", valid: true, description: "Good lighting helps our AI work better" },
    { icon: X, text: "No Sunglasses", valid: false, description: "Eyes should be visible" },
    { icon: X, text: "No Filters", valid: false, description: "Natural photos work best" },
  ];

  return (
    <StepWizard currentStep={3} totalSteps={4}>
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/details', { state: { bookType } })}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-magic"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Details
          </button>
        </div>
        <div className="text-center mb-12">
          <h1 className="font-fairytale text-4xl md:text-5xl font-bold text-foreground mb-4">
            Upload Your Hero's Photo
          </h1>
          <p className="font-magic text-lg text-muted-foreground">
            Let's bring your character to life!
          </p>
        </div>

        <div className="space-y-8">
          {/* Upload Area */}
          <Card className="border-2 border-dashed border-primary/50 shadow-magic overflow-hidden">
            <CardContent className="p-0">
              <div
                className={`relative min-h-[300px] flex flex-col items-center justify-center transition-all duration-300 ${
                  isDragging 
                    ? 'bg-primary/10 border-primary' 
                    : uploadedImage 
                      ? 'bg-background' 
                      : 'bg-gradient-fairy hover:bg-primary/5'
                }`}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onDragEnter={() => setIsDragging(true)}
                onDragLeave={() => setIsDragging(false)}
              >
                {uploadedImage ? (
                  <div className="relative w-full">
                    <img 
                      src={uploadedImage} 
                      alt="Uploaded hero" 
                      className="w-full max-h-96 object-contain rounded-lg shadow-glow"
                    />
                    <div className="absolute top-4 right-4">
                      <div className="bg-primary text-white rounded-full p-2 shadow-sparkle">
                        <Sparkles className="h-5 w-5" />
                      </div>
                    </div>
                    <button
                      onClick={() => setUploadedImage(null)}
                      className="absolute top-4 left-4 bg-background/80 hover:bg-background rounded-full p-2 transition-colors"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <UploadIcon className="h-16 w-16 text-primary/60 mb-4" />
                    <h3 className="font-magic text-xl font-semibold mb-2">
                      {isDragging ? 'Drop your photo here!' : 'Upload Photo'}
                    </h3>
                    <p className="text-muted-foreground font-magic mb-6 text-center">
                      Drag and drop your image or click to browse
                    </p>
                    <MagicButton variant="magic" size="lg">
                      <label htmlFor="photo-upload" className="cursor-pointer">
                        Choose Photo
                      </label>
                    </MagicButton>
                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleFileInput}
                      className="hidden"
                    />
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Upload Tips */}
          <Card className="border border-border/50 shadow-sparkle">
            <CardContent className="p-6">
              <h3 className="font-magic text-lg font-semibold mb-4 text-center">
                📸 Photo Tips for Best Results
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {uploadTips.map((tip, index) => {
                  const Icon = tip.icon;
                  return (
                    <div key={index} className="flex items-start gap-3">
                      <div className={`p-2 rounded-full ${tip.valid ? 'bg-green-100' : 'bg-red-100'}`}>
                        {tip.valid ? (
                          <Check className="h-4 w-4 text-green-600" />
                        ) : (
                          <Icon className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                      <div>
                        <span className="font-magic font-medium text-sm">{tip.text}</span>
                        <p className="text-xs text-muted-foreground">{tip.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Generate Avatars Button */}
          {uploadedImage && !generatedAvatars.length && (
            <div className="text-center pt-8">
              <MagicButton
                variant="hero"
                size="hero"
                onClick={handleGenerateAvatars}
                disabled={isGenerating}
                className="group"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                    <span>Creating Magic...</span>
                    <Loader2 className="ml-2 h-6 w-6 animate-spin" />
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-6 w-6 group-hover:animate-spin" />
                    <span>Generate Career Avatars!</span>
                    <Sparkles className="ml-2 h-6 w-6 group-hover:animate-spin" />
                  </>
                )}
              </MagicButton>
            </div>
          )}

          {/* Face Swapping Progress */}
          {isSwapping && (
            <div className="text-center py-8">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <h3 className="font-fairytale text-2xl font-bold text-foreground">
                  🎭 Creating Face-Swapped Magic...
                </h3>
                <p className="font-magic text-muted-foreground">
                  Blending your face with each career avatar
                </p>
              </div>
            </div>
          )}

          {/* Sketch Generation Progress */}
          {isGeneratingSketches && (
            <div className="text-center py-8">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <h3 className="font-fairytale text-2xl font-bold text-foreground">
                  🎨 Creating Coloring Page Sketches...
                </h3>
                <p className="font-magic text-muted-foreground">
                  Converting face-swapped images to pencil sketches (processing one at a time)
                </p>
              </div>
            </div>
          )}

          {/* Generated Avatars Display */}
          {(generatedAvatars.length > 0 || swappedAvatars.length > 0 || sketchAvatars.length > 0) && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="font-fairytale text-3xl font-bold text-foreground mb-2">
                  🚀 Your Career Avatar Journey
                </h2>
                <p className="font-magic text-muted-foreground">
                  {sketchAvatars.length > 0 
                    ? `🎨 Complete! ${sketchAvatars.filter(item => item.sketchImage).length} coloring page sketches ready!` 
                    : swappedAvatars.length > 0 
                      ? `🎭 Face swap in progress... ${swappedAvatars.filter(item => item.success).length}/${generatedAvatars.length} completed` 
                      : `✨ Step 1: ${generatedAvatars.length} AI avatars generated!`
                  }
                </p>
                
                {/* Debug section - temporary */}
                {swappedAvatars.length > 0 && (
                  <div className="mt-4 p-4 bg-yellow-100 rounded-lg">
                    <h3 className="font-bold text-yellow-800">Debug Info:</h3>
                    <p className="text-sm text-yellow-700">
                      Swapped Avatars: {swappedAvatars.length} | 
                      Successful: {swappedAvatars.filter(item => item.success).length} | 
                      With Images: {swappedAvatars.filter(item => item.swappedImage).length}
                    </p>
                    <div className="text-xs text-yellow-600 mt-2">
                      {swappedAvatars.map((item, index) => (
                        <div key={index}>
                          {item.name}: {item.success ? '✅' : '❌'} {item.swappedImage ? '🖼️' : '📄'}
                        </div>
                      ))}
                    </div>
                    <button 
                      onClick={() => {
                        console.log('🎭 Force display test - swappedAvatars:', swappedAvatars);
                        console.log('🎭 Force display test - generatedAvatars:', generatedAvatars);
                      }}
                      className="mt-2 px-3 py-1 bg-blue-500 text-white rounded text-xs"
                    >
                      Log Data to Console
                    </button>
                  </div>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {(swappedAvatars.length > 0 ? swappedAvatars : generatedAvatars).map((item, index) => {
                  // Debug: Log what we're rendering
                  console.log(`🎭 Rendering item ${index}:`, {
                    name: item.name,
                    id: item.id,
                    source: swappedAvatars.length > 0 ? 'swappedAvatars' : 'generatedAvatars',
                    hasImageUrl: !!item.imageUrl,
                    hasSwappedImage: !!item.swappedImage,
                    success: item.success
                  });
                  
                  // Find corresponding face-swapped and sketch versions
                  const swappedItem = swappedAvatars.find(s => s.id === item.id) || null;
                  const sketchItem = sketchAvatars.find(s => s.id === item.id) || null;
                  
                  console.log(`🎭 Avatar ${item.name}:`, { 
                    avatarId: item.id, 
                    swappedItem: swappedItem ? { id: swappedItem.id, swappedImage: swappedItem.swappedImage } : null,
                    sketchItem: sketchItem ? { id: sketchItem.id, sketchImage: sketchItem.sketchImage } : null
                  });
                  
                  // Use the appropriate image source based on what's available
                  const avatarImage = item.imageUrl || item.avatarImage || item.swappedImage;
                  const swappedImage = swappedItem?.swappedImage || null;
                  const sketchImage = sketchItem?.sketchImage || null;
                  const hasError = swappedItem?.error || null;
                  
                  return (
                    <Card key={item.id || index} className="overflow-hidden shadow-sparkle hover:shadow-glow transition-all duration-300 group">
                      <CardContent className="p-0">
                        {/* Three-column layout for all stages */}
                        {sketchImage ? (
                          <div className="grid grid-cols-3 gap-1">
                            {/* Profession label spanning all columns */}
                            <div className="col-span-3 p-3 bg-muted/50 text-center">
                              <h3 className="font-magic font-semibold text-sm text-foreground">
                                {item.name}
                              </h3>
                              <p className="text-xs text-muted-foreground capitalize">
                                {item.category || 'Professional'}
                              </p>
                              <div className="flex items-center justify-center gap-2 mt-1">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <span className="text-xs text-green-600">Complete</span>
                              </div>
                            </div>
                            
                            {/* Avatar Image */}
                            <div className="relative aspect-[3/4] overflow-hidden">
                              <img
                                src={avatarImage}
                                alt={`${item.name} avatar`}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              <div className="absolute bottom-1 left-1">
                                <div className="bg-blue-500/80 text-white rounded text-xs px-1 py-0.5">
                                  Original
                                </div>
                              </div>
                            </div>
                            
                            {/* Face-Swapped Image */}
                            <div className="relative aspect-[3/4] overflow-hidden">
                              {swappedImage ? (
                                <>
                                  <img
                                    src={swappedImage}
                                    alt={`Your child as ${item.name}`}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                  <div className="absolute bottom-1 left-1">
                                    <div className="bg-green-500/80 text-white rounded text-xs px-1 py-0.5">
                                      🎭 Swapped
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div className="w-full h-full bg-muted flex items-center justify-center">
                                  {item.error ? (
                                    <div className="text-center p-1">
                                      <X className="h-3 w-3 text-red-500 mx-auto mb-1" />
                                      <p className="text-xs text-red-500">Failed</p>
                                    </div>
                                  ) : (
                                    <X className="h-4 w-4 text-muted-foreground" />
                                  )}
                                </div>
                              )}
                            </div>
                            
                            {/* Sketch Image */}
                            <div className="relative aspect-[3/4] overflow-hidden">
                              {sketchImage ? (
                                <>
                                  <img
                                    src={sketchImage}
                                    alt={`${item.name} coloring page`}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                  <div className="absolute bottom-1 left-1">
                                    <div className="bg-purple-500/80 text-white rounded text-xs px-1 py-0.5">
                                      🎨 Sketch
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div className="w-full h-full bg-muted flex items-center justify-center">
                                  <X className="h-4 w-4 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          /* Single image layout for non-sketch items */
                          <>
                            {(swappedImage || avatarImage) ? (
                              <div className="relative aspect-[3/4] overflow-hidden">
                                <img
                                  src={swappedImage || avatarImage}
                                  alt={swappedImage ? `Your child as ${item.name}` : `${item.name} avatar`}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                                
                                <div className="absolute top-2 right-2">
                                  {swappedImage ? (
                                    <div className="bg-green-500/90 text-white rounded-full p-1 text-xs font-medium px-2">
                                      🎭 Ready
                                    </div>
                                  ) : (
                                    <div className="bg-primary/80 text-white rounded-full p-1">
                                      <Sparkles className="h-4 w-4 animate-pulse" />
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="aspect-[3/4] bg-muted flex items-center justify-center">
                                <div className="text-center">
                                  <X className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                  <p className="text-sm text-muted-foreground">
                                    {hasError ? 'Face swap failed' : 'Failed to generate'}
                                  </p>
                                  {hasError && (
                                    <p className="text-xs text-red-500 mt-1 max-w-[200px] truncate">
                                      {hasError}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                            <div className="p-4">
                              <h3 className="font-magic font-semibold text-lg text-foreground mb-1">
                                {item.name}
                              </h3>
                              <p className="text-sm text-muted-foreground capitalize">
                                {item.category || 'Professional'}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <span className="text-xs text-green-600">AI Avatar</span>
                                {swappedImage && (
                                  <>
                                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                    <span className="text-xs text-blue-600">Face Swapped</span>
                                  </>
                                )}
                                {sketchImage && (
                                  <>
                                    <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                    <span className="text-xs text-purple-600">Sketch Ready</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Generate More Button - reset entire workflow */}
              {generatedAvatars.length > 0 && !isGenerating && !isSwapping && !isGeneratingSketches && (
                <div className="text-center pt-4">
                  <MagicButton
                    variant="magic"
                    size="lg"
                    onClick={handleGenerateAvatars}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Start New Journey
                      </>
                    )}
                  </MagicButton>
                </div>
              )}

              {/* Download Sketches Button */}
              {sketchAvatars.length > 0 && (
                <div className="text-center pt-6">
                  <MagicButton
                    variant="hero"
                    size="lg"
                    onClick={async () => {
                      try {
                        const sketches = sketchAvatars.filter(item => item.sketchImage);
                        for (const [index, item] of sketches.entries()) {
                          const response = await fetch(item.sketchImage);
                          const blob = await response.blob();
                          const url = window.URL.createObjectURL(blob);
                          
                          const link = document.createElement('a');
                          link.href = url;
                          link.download = `coloring-page-${item.name || index + 1}.jpg`;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                          
                          // Clean up the blob URL
                          window.URL.revokeObjectURL(url);
                        }
                        toast.success(`Downloaded ${sketches.length} coloring page sketches!`);
                      } catch (error) {
                        console.error('Download failed:', error);
                        toast.error('Download failed. Please try again.');
                      }
                    }}
                    className="group"
                  >
                    <UploadIcon className="mr-2 h-5 w-5 group-hover:animate-bounce" />
                    <span>Download All Sketches ({sketchAvatars.filter(item => item.sketchImage).length})</span>
                    <UploadIcon className="ml-2 h-5 w-5 group-hover:animate-bounce" />
                  </MagicButton>
                </div>
              )}

              {/* Download All Face-Swapped Button - only show if no sketches yet */}
              {swappedAvatars.length > 0 && sketchAvatars.length === 0 && (
                <div className="text-center pt-6">
                  <MagicButton
                    variant="hero"
                    size="lg"
                    onClick={async () => {
                      try {
                        for (const [index, item] of swappedAvatars.entries()) {
                          if (item.swappedImage) {
                            const response = await fetch(item.swappedImage);
                            const blob = await response.blob();
                            const url = window.URL.createObjectURL(blob);
                            
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = `face-swapped-${item.name || index + 1}.jpg`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            
                            // Clean up the blob URL
                            window.URL.revokeObjectURL(url);
                          }
                        }
                        toast.success(`Downloaded ${swappedAvatars.length} face-swapped images!`);
                      } catch (error) {
                        console.error('Download failed:', error);
                        toast.error('Download failed. Please try again.');
                      }
                    }}
                    className="group"
                  >
                    <UploadIcon className="mr-2 h-5 w-5 group-hover:animate-bounce" />
                    <span>Download Face-Swapped ({swappedAvatars.length})</span>
                    <UploadIcon className="ml-2 h-5 w-5 group-hover:animate-bounce" />
                  </MagicButton>
                </div>
              )}
              
              {/* Download All Images Button */}
              {(swappedAvatars.length > 0 || sketchAvatars.length > 0) && (
                <div className="text-center pt-6">
                  <MagicButton
                    variant="hero"
                    size="lg"
                    onClick={handleDownloadAllImages}
                    disabled={isCreatingZip}
                    className="group"
                  >
                    {isCreatingZip ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        <span>Creating ZIP...</span>
                        <Loader2 className="ml-2 h-5 w-5 animate-spin" />
                      </>
                    ) : (
                      <>
                        <Download className="mr-2 h-5 w-5 group-hover:animate-bounce" />
                        <span>Download All Images (ZIP) - {(() => {
                          const faceSwappedCount = swappedAvatars.filter(item => item.swappedImage).length;
                          const sketchCount = sketchAvatars.filter(item => item.sketchImage).length;
                          return `${faceSwappedCount + sketchCount} images`;
                        })()}</span>
                        <Download className="ml-2 h-5 w-5 group-hover:animate-bounce" />
                      </>
                    )}
                  </MagicButton>
                  <p className="text-sm text-muted-foreground mt-2">
                    Includes both face-swapped images and coloring page sketches
                  </p>
                </div>
              )}

              {/* Progress Indicator */}
              {generatedAvatars.length > 0 && (
                <div className="text-center pt-4">
                  <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
                    <div className={`flex items-center gap-2 ${generatedAvatars.length > 0 ? 'text-primary' : ''}`}>
                      <div className={`w-3 h-3 rounded-full ${generatedAvatars.length > 0 ? 'bg-primary' : 'bg-muted'}`}></div>
                      <span>AI Avatars Generated</span>
                    </div>
                    <div className={`flex items-center gap-2 ${swappedAvatars.length > 0 ? 'text-primary' : ''}`}>
                      <div className={`w-3 h-3 rounded-full ${swappedAvatars.length > 0 ? 'bg-primary' : 'bg-muted'}`}></div>
                      <span>Face Swap</span>
                    </div>
                    <div className={`flex items-center gap-2 ${sketchAvatars.length > 0 ? 'text-primary' : ''}`}>
                      <div className={`w-3 h-3 rounded-full ${sketchAvatars.length > 0 ? 'bg-primary' : 'bg-muted'}`}></div>
                      <span>Sketch Generation</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </StepWizard>
  );
};