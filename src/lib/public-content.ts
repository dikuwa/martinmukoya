import { db } from "@/lib/db";
import type { PublicSiteConfig } from "@/lib/public-site-config";

export type ProjectListItem = { id?: string; title: string; description: string; iconKey: string; sortOrder: number };
export type ProjectGalleryImage = { id?: string; url: string; alt?: string; caption?: string; sortOrder?: number };
export type PublicProject = PublicSiteConfig["projects"][number] & {
  eyebrow?: string;
  timeline?: string;
  role?: string;
  deliverables?: string[];
  stackSummary?: string;
  benefits?: ProjectListItem[];
  capabilities?: ProjectListItem[];
  coverImageAlt?: string;
  coverThumbnails?: ProjectGalleryImage[];
  galleryImages?: ProjectGalleryImage[];
  caseStudyContent?: string;
  ctaEyebrow?: string;
  ctaTitle?: string;
  ctaDescription?: string;
  ctaPrimaryLabel?: string;
  ctaPrimaryUrl?: string;
  ctaSecondaryLabel?: string;
  ctaSecondaryUrl?: string;
};
export type PublicBlogPost = PublicSiteConfig["blogPosts"][number] & {
  coverImageAlt?: string;
};
export type PublicTestimonial = Omit<PublicSiteConfig["testimonials"][number], "clientName" | "role" | "company" | "quote" | "image"> & {
  clientName: string;
  role: string;
  company: string;
  quote: string;
  image: string;
};
export type PublicFAQ = PublicSiteConfig["faqs"][number];

export type PublicContent = {
  projects: PublicProject[];
  featuredProjects: PublicProject[];
  blogPosts: PublicBlogPost[];
  testimonials: PublicTestimonial[];
  faqs: PublicFAQ[];
};

const PROJECT_IMAGE_FALLBACK = "/assets/hero-images/webp/hero-image.webp";
const legacyProjectImagePaths: Record<string, string> = {
  "/assets/backgrounds/webP/brand-04.webp": "/assets/backgrounds/webP/map-01.webp",
  "/assets/backgrounds/webP/brand-05.webp": "/assets/backgrounds/webP/map-02.webp",
  "/assets/backgrounds/webP/brand-06.webp": "/assets/backgrounds/webP/map-03.webp"
};

/** Resolve historical database paths without mutating stored project content. */
export function resolveProjectImagePath(path: string | null | undefined): string {
  if (!path) return PROJECT_IMAGE_FALLBACK;
  return legacyProjectImagePaths[path] || path;
}

function contentParagraphs(content: string) {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs.length > 0 ? paragraphs : [content];
}

function objectArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter((item): item is T => Boolean(item && typeof item === "object")) : [];
}

export async function getPublicContent(site: PublicSiteConfig, siteId?: string | null): Promise<PublicContent> {
  if (!siteId) {
    return {
      projects: site.projects,
      featuredProjects: site.projects.filter((project) => project.featured),
      blogPosts: site.blogPosts as PublicBlogPost[],
      testimonials: [...site.testimonials],
      faqs: [...site.faqs]
    };
  }

  const [dbProjects, dbBlogPosts, dbTestimonials, dbFaqs] = await Promise.all([
    db.project.findMany({
      where: { published: true, sites: { some: { id: siteId } } },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }]
    }),
    db.blogPost.findMany({
      where: { published: true, sites: { some: { id: siteId } } },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }]
    }),
    db.testimonial.findMany({
      where: { published: true, sites: { some: { id: siteId } } },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }]
    }),
    db.fAQ.findMany({
      where: { published: true, sites: { some: { id: siteId } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    })
  ]);

  const projects = dbProjects.length > 0
    ? dbProjects.map((project): PublicProject => ({
      title: project.title,
      slug: project.slug,
      summary: project.summary,
      description: project.description,
      problem: project.problem,
      solution: project.solution,
      outcome: project.outcome || "The build created a cleaner path from visitor intent to business follow-up.",
      clientType: project.clientType || "Business",
      industry: project.industry || "Digital systems",
      eyebrow: project.eyebrow || "",
      timeline: project.timeline || undefined,
      role: project.role || "",
      deliverables: project.deliverables,
      stackSummary: project.stackSummary || "",
      benefits: objectArray<ProjectListItem>(project.benefits),
      capabilities: objectArray<ProjectListItem>(project.capabilities),
      coverImage: resolveProjectImagePath(project.coverImage),
      coverImageAlt: project.coverImageAlt || "",
      coverThumbnails: objectArray<ProjectGalleryImage>(project.coverThumbnails).map((image) => ({ ...image, url: resolveProjectImagePath(image.url) })),
      gallery: (project.gallery.length > 0 ? project.gallery : [project.coverImage]).map(resolveProjectImagePath),
      galleryImages: objectArray<ProjectGalleryImage>(project.galleryImages).map((image) => ({ ...image, url: resolveProjectImagePath(image.url) })),
      techStack: project.techStack,
      services: project.services,
      liveUrl: project.liveUrl || "",
      githubUrl: project.githubUrl || "",
      caseStudyContent: project.caseStudyContent,
      ctaEyebrow: project.ctaEyebrow || undefined,
      ctaTitle: project.ctaTitle || undefined,
      ctaDescription: project.ctaDescription || undefined,
      ctaPrimaryLabel: project.ctaPrimaryLabel || undefined,
      ctaPrimaryUrl: project.ctaPrimaryUrl || undefined,
      ctaSecondaryLabel: project.ctaSecondaryLabel || undefined,
      ctaSecondaryUrl: project.ctaSecondaryUrl || undefined,
      featured: project.featured,
      sortOrder: project.sortOrder
    }))
    : site.projects;

  const blogPosts = dbBlogPosts.length > 0
    ? dbBlogPosts.map((post): PublicBlogPost => ({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      category: post.category || "Updates",
      tags: post.tags,
      coverImage: post.coverImage || "/assets/backgrounds/webP/brand-01.webp",
      coverImageAlt: post.coverImageAlt || undefined,
      publishedAt: (post.publishedAt || post.createdAt).toISOString(),
      content: contentParagraphs(post.content)
    }))
    : site.blogPosts;

  const testimonials = dbTestimonials.length > 0
    ? dbTestimonials.map((testimonial): PublicTestimonial => ({
      clientName: testimonial.clientName,
      role: testimonial.role || "Client",
      company: testimonial.company || site.brandName,
      quote: testimonial.quote,
      image: testimonial.image || "/assets/testimonials/testimonials.png"
    }))
    : site.testimonials;

  const faqs = dbFaqs.length > 0
    ? dbFaqs.map((faq): PublicFAQ => ({
      question: faq.question,
      answer: faq.answer
    }))
    : site.faqs;

  return {
    projects,
    featuredProjects: projects.filter((project) => project.featured),
    blogPosts,
    testimonials: [...testimonials],
    faqs
  };
}
