import React from "react";
import { Sparkles, Star, Heart, BookOpen } from "lucide-react";

export const FloatingElements: React.FC = () => {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Floating Icons */}
      <div className="absolute top-20 left-10 float">
        <BookOpen className="h-8 w-8 text-primary/30 sparkle" />
      </div>
      <div className="absolute top-32 right-16 float" style={{ animationDelay: "1s" }}>
        <Star className="h-6 w-6 text-accent/40 sparkle" />
      </div>
      <div className="absolute top-64 left-20 float" style={{ animationDelay: "2s" }}>
        <Heart className="h-7 w-7 text-secondary/30 sparkle" />
      </div>
      <div className="absolute bottom-32 right-20 float" style={{ animationDelay: "0.5s" }}>
        <Sparkles className="h-8 w-8 text-primary/30 sparkle" />
      </div>
      <div className="absolute bottom-48 left-12 float" style={{ animationDelay: "1.5s" }}>
        <Star className="h-5 w-5 text-accent/30 sparkle" />
      </div>
      
      {/* Additional sparkles for mobile */}
      <div className="absolute top-40 right-8 float md:hidden" style={{ animationDelay: "0.8s" }}>
        <Sparkles className="h-6 w-6 text-primary/20 sparkle" />
      </div>
      <div className="absolute bottom-40 left-8 float md:hidden" style={{ animationDelay: "1.2s" }}>
        <Heart className="h-5 w-5 text-secondary/20 sparkle" />
      </div>
    </div>
  );
};