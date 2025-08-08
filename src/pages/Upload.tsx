import React, { useState, useCallback } from "react";
import { StepWizard } from "@/components/StepWizard";
import { MagicButton } from "@/components/ui/magic-button";
import { Card, CardContent } from "@/components/ui/card";
import { Upload as UploadIcon, Check, X, Camera, Sun, Sparkles, ArrowLeft, Loader2 } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

    setIsSwapping(true);
    setSwappedAvatars([]);

    try {
      const { data, error } = await supabase.functions.invoke('face-swap', {
        body: {
          avatars,
          uploadedImageUrl: uploadedImage
        }
      });

      if (error) {
        console.error('Error face swapping:', error);
        toast.error('Failed to create face swapped images. Please try again.');
        return;
      }

      if (data?.swappedAvatars) {
        setSwappedAvatars(data.swappedAvatars);
        toast.success(`🎭 Created ${data.swappedAvatars.length} face-swapped images!`);
        
        // Automatically start sketch generation after face swapping
        handleGenerateSketches(data.swappedAvatars);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Something went wrong with face swapping. Please try again.');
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
    setGeneratedAvatars([]);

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
        toast.success(`Generated ${data.avatars.length} magical avatars!`);
        
        // Automatically start face swapping after avatars are generated
        handleFaceSwap(data.avatars);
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
        const successfulSketches = data.sketches.filter((item: any) => item.sketchImage);
        toast.success(`🎨 Created ${successfulSketches.length} coloring page sketches!`);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Something went wrong with sketch generation. Please try again.');
    } finally {
      setIsGeneratingSketches(false);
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
                  Converting face-swapped images to pencil sketches
                </p>
              </div>
            </div>
          )}

          {/* Generated Avatars Display */}
          {(generatedAvatars.length > 0 || swappedAvatars.length > 0 || sketchAvatars.length > 0) && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="font-fairytale text-3xl font-bold text-foreground mb-2">
                  {sketchAvatars.length > 0 ? '🎨 Your Coloring Page Collection' : 
                   swappedAvatars.length > 0 ? '🎭 Your Face-Swapped Career Avatars' : 
                   '✨ Your Magical Career Avatars ✨'}
                </h2>
                <p className="font-magic text-muted-foreground">
                  {sketchAvatars.length > 0 
                    ? `${sketchAvatars.filter(item => item.sketchImage).length} coloring page sketches ready!` 
                    : swappedAvatars.length > 0 
                      ? `${swappedAvatars.length} face-swapped images ready!` 
                      : `${generatedAvatars.length} unique avatars generated just for you!`
                  }
                </p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {(sketchAvatars.length > 0 ? sketchAvatars : 
                  swappedAvatars.length > 0 ? swappedAvatars : generatedAvatars).map((item, index) => {
                  const hasSketch = 'sketchImage' in item;
                  const isSwapped = 'swappedImage' in item;
                  const avatarImage = isSwapped ? item.avatarImage : item.imageUrl;
                  const swappedImage = isSwapped ? item.swappedImage : null;
                  const sketchImage = hasSketch ? item.sketchImage : null;
                  
                  return (
                    <Card key={item.id || index} className="overflow-hidden shadow-sparkle hover:shadow-glow transition-all duration-300 group">
                      <CardContent className="p-0">
                        {/* Three-column layout for sketches */}
                        {hasSketch ? (
                          <div className="grid grid-cols-3 gap-1">
                            {/* Profession label spanning all columns */}
                            <div className="col-span-3 p-3 bg-muted/50 text-center">
                              <h3 className="font-magic font-semibold text-sm text-foreground">
                                {item.name}
                              </h3>
                              <p className="text-xs text-muted-foreground capitalize">
                                {item.category || 'Professional'}
                              </p>
                            </div>
                            
                            {/* Avatar Image */}
                            <div className="relative aspect-square overflow-hidden">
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
                            <div className="relative aspect-square overflow-hidden">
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
                                  <X className="h-4 w-4 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                            
                            {/* Sketch Image */}
                            <div className="relative aspect-square overflow-hidden">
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
                                    {isSwapped ? 'Face swap failed' : 'Failed to generate'}
                                  </p>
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
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Generate More Button - only show if we haven't started face swapping */}
              {generatedAvatars.length > 0 && swappedAvatars.length === 0 && !isSwapping && (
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
                        Generate More Avatars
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
              
              {/* Face Swap Button - manual trigger if needed */}
              {generatedAvatars.length > 0 && swappedAvatars.length === 0 && !isSwapping && (
                <div className="text-center pt-4">
                  <MagicButton
                    variant="hero"
                    size="lg"
                    onClick={() => handleFaceSwap(generatedAvatars)}
                    disabled={isSwapping}
                    className="group"
                  >
                    <Sparkles className="mr-2 h-5 w-5 group-hover:animate-spin" />
                    <span>🎭 Create Face-Swapped Versions</span>
                    <Sparkles className="ml-2 h-5 w-5 group-hover:animate-spin" />
                  </MagicButton>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </StepWizard>
  );
};