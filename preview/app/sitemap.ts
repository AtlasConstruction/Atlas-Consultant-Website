import type { MetadataRoute } from "next";
import { blogTopics, landingPages, projects, services } from "@/lib/site-data";
import { knowledgeTopics } from "@/lib/knowledge-data";
import { absoluteUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/about", priority: 0.8, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.8, changeFrequency: "monthly" },
    { path: "/services", priority: 0.95, changeFrequency: "weekly" },
    { path: "/projects", priority: 0.75, changeFrequency: "monthly" },
    { path: "/process", priority: 0.7, changeFrequency: "monthly" },
    { path: "/why-structural-audit", priority: 0.85, changeFrequency: "monthly" },
    { path: "/tendering", priority: 0.75, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.65, changeFrequency: "monthly" },
    { path: "/blog", priority: 0.75, changeFrequency: "weekly" },
    { path: "/knowledge-centre", priority: 0.85, changeFrequency: "weekly" },
    { path: "/knowledge-centre/glossary", priority: 0.65, changeFrequency: "monthly" },
    { path: "/privacy-policy", priority: 0.35, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.35, changeFrequency: "yearly" }
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: absoluteUrl(route.path),
      lastModified: now,
      changeFrequency: route.changeFrequency as MetadataRoute.Sitemap[number]["changeFrequency"],
      priority: route.priority
    })),
    ...services.map((service) => ({
      url: absoluteUrl(`/services/${service.slug}`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.9
    })),
    ...landingPages.map(([slug]) => ({
      url: absoluteUrl(`/${slug}`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.82
    })),
    ...projects.map((project) => ({
      url: absoluteUrl(`/projects/${project.slug}`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.62
    })),
    ...blogTopics.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.68
    })),
    ...knowledgeTopics
      .filter((topic) => topic.category !== "BOQ & Rate Analysis")
      .map((topic) => ({
        url: absoluteUrl(`/knowledge-centre/${topic.slug}`),
        lastModified: now,
        changeFrequency: "monthly" as const,
        priority: 0.7
      }))
  ];
}
