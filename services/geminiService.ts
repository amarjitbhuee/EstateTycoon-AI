
import { GoogleGenAI, Type } from "@google/genai";
import { Property, MarketEvent } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const generateMarketEvent = async (): Promise<MarketEvent> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Generate a realistic California real estate market news event (e.g., Tech layoffs, interest rate drops, new fire insurance regulations, Central Valley agricultural boom in Bakersfield, coastal erosion). Return JSON with 'title', 'description', and 'multiplier' (between 0.8 and 1.2).",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            multiplier: { type: Type.NUMBER }
          },
          required: ["title", "description", "multiplier"]
        }
      }
    });
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Failed to generate market event:", error);
    return {
      title: "Stable California Market",
      description: "Steady demand across the coastal regions and central valley keeps prices firm.",
      multiplier: 1.0
    };
  }
};

export const generatePropertyImage = async (property: Property): Promise<string> => {
  try {
    const priceFormatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(property.basePrice);
    
    // Architectural context for prompt
    let archStyle = "California Ranch house";
    if (property.neighborhood === 'Exclusive') archStyle = "Massive iconic Bel Air glass mansion or gated Beverly Park compound exterior with grand entrance";
    else if (property.neighborhood === 'Luxury') archStyle = "Contemporary Malibu beachfront home front view or sleek Hollywood Hills glass house facade";
    else if (property.neighborhood === 'Mid') {
      if (property.name.includes("Bakersfield")) archStyle = "High-end Stockdale Estates family home, clean white stucco, red tile roof, lush green lawn";
      else archStyle = "Pasadena Craftsman facade with large front porch or Silicon Valley modern suburban front view";
    }
    else {
      if (property.name.includes("Bakersfield")) archStyle = "Sunny modest stucco house front in Bakersfield, Oildale fixer or Panorama cottage, dry xeriscaped lawn, high sun";
      else archStyle = "Standard California suburban stucco bungalow or Spanish-style single-story cottage";
    }

    // Specific visual cues for the property type (Single vs Multi-unit)
    let typeVisual = "";
    if (property.type === 'Duplex') {
      typeVisual = "A symmetrical duplex facade showing two separate front doors and divided architecture for two units.";
    } else if (property.type === 'Triplex') {
      typeVisual = "A three-unit residential complex showing three distinct entrances or a three-door facade from the sidewalk.";
    } else if (property.type === 'Fourplex') {
      typeVisual = "A multi-unit fourplex building, two stories, with visible mailbox banks and four front entries.";
    } else {
      typeVisual = "A classic single-family home exterior with a prominent front door and attached driveway.";
    }

    const prompt = `Professional real estate architectural photography of the front exterior of a ${property.type} in California.
    Context: The property is valued at ${priceFormatted}. 
    Focus: Direct street-level view of the front facade and main entrance. 
    Property Detail: ${typeVisual}
    Architecture Style: ${archStyle}. 
    Environment: Bright California sunshine, clear blue sky, palm trees in the landscape.
    Quality: High-end listing photo, 8k resolution, wide-angle lens, cinematic golden hour lighting, sharp focus on architectural details and curb appeal.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        imageConfig: { aspectRatio: "16:9" }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return `https://picsum.photos/seed/${property.id}/800/450`;
  } catch (error) {
    console.error("Image generation failed:", error);
    return `https://picsum.photos/seed/${property.id}/800/450`;
  }
};

export const getAgentAdvice = async (property: Property, marketConditions: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are a high-stakes California real estate advisor. Analyze this asset: ${JSON.stringify(property)}. Market context: ${marketConditions}. Provide 2 sentences of professional investment advice regarding the hold vs sell decision for this specific unit count and location.`,
    });
    return response.text || "Hold this asset; California inventory remains constrained and replacement costs are rising.";
  } catch (error) {
    return "The California market remains resilient. Trust your equity!";
  }
};
