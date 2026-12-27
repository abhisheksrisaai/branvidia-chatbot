export const company = {
  name: "Branvidia",
  url: "https://www.branvidia.com/",
  tagline: "Ideas into impact.",
};
// Business claims grounded in research/branvidia-business-research.md. No invented metrics.
export const services = [
  {
    title: "Brand & creative",
    description:
      "Build a recognizable identity with purposeful design and a clear brand story.",
    icon: "brand",
  },
  {
    title: "Web & digital experiences",
    description:
      "Bring your business online with websites and digital experiences built around your customers.",
    icon: "web",
  },
  {
    title: "AI & automation",
    description:
      "Explore smarter workflows and AI-powered tools for everyday business challenges.",
    icon: "ai",
  },
] as const;
export const reportSections = [
  "Business Overview",
  "Google Business Profile Review",
  "Customer Review Insights",
  "Photo Insights",
  "Problems Identified",
  "AI Optimization Suggestions",
  "Suggested Review Responses",
  "Suggested Next Steps",
] as const;
export const businessFields = [
  "Business name",
  "Business category",
  "Products or services",
  "Target audience",
  "Business goals",
] as const;
export const starters = [
  "Explore Branvidia’s services",
  "Understand my online presence",
  "Find opportunities for my business",
] as const;
