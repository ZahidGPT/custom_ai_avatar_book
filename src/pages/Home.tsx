import React from "react";
import { MagicButton } from "@/components/ui/magic-button";
import { FloatingElements } from "@/components/FloatingElements";
import { BookOpen, Users, Heart } from "lucide-react";
import { useNavigate } from "react-router-dom";
import heroBackground from "@/assets/career-hero-background.jpg";

export const Home: React.FC = () => {
  const navigate = useNavigate();

  const handleBookTypeSelect = (type: string) => {
    navigate('/details', { state: { bookType: type } });
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Hero Background */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${heroBackground})` }}
      >
        <div className="absolute inset-0 bg-gradient-fairy/80" />
      </div>

      {/* Floating Elements */}
      <FloatingElements />

      {/* Main Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center max-w-4xl mx-auto mb-16">
          {/* Main Title */}
          <h1 className="font-fairytale text-5xl md:text-7xl font-bold text-foreground mb-6 sparkle">
            Build Your Dream Career Story
          </h1>
          
          {/* Subtitle */}
          <p className="font-magic text-xl md:text-2xl text-muted-foreground mb-12 max-w-2xl mx-auto">
            Create a personalized career journey book that inspires and motivates.
          </p>

          {/* CTA Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto">
            {/* Children's Book */}
            <div className="group">
              <MagicButton
                variant="hero"
                size="hero"
                onClick={() => handleBookTypeSelect('children')}
                className="w-full flex flex-col items-center gap-3 py-8 float group-hover:scale-105"
              >
                <BookOpen className="h-12 w-12" />
                <span className="font-fairytale text-xl font-semibold">
                  Children's Book
                </span>
                <span className="text-sm opacity-90 font-magic">
                  Ages 1-12
                </span>
              </MagicButton>
            </div>

            {/* Adult Book */}
            <div className="group" style={{ animationDelay: "0.2s" }}>
              <MagicButton
                variant="hero"
                size="hero"
                onClick={() => handleBookTypeSelect('adult')}
                className="w-full flex flex-col items-center gap-3 py-8 float group-hover:scale-105"
              >
                <Users className="h-12 w-12" />
                <span className="font-fairytale text-xl font-semibold">
                  Adult Book
                </span>
                <span className="text-sm opacity-90 font-magic">
                  Grown-up adventures
                </span>
              </MagicButton>
            </div>

            {/* Couple's Book */}
            <div className="group" style={{ animationDelay: "0.4s" }}>
              <MagicButton
                variant="hero"
                size="hero"
                onClick={() => handleBookTypeSelect('couple')}
                className="w-full flex flex-col items-center gap-3 py-8 float group-hover:scale-105"
              >
                <Heart className="h-12 w-12" />
                <span className="font-fairytale text-xl font-semibold">
                  Couple's Book
                </span>
                <span className="text-sm opacity-90 font-magic">
                  Love stories
                </span>
              </MagicButton>
            </div>
          </div>
        </div>

        {/* Tagline */}
        <div className="text-center">
          <p className="font-magic text-muted-foreground">
            ✨ Where children become heroes ✨
          </p>
        </div>
      </div>
    </div>
  );
};