export type Project = {
  key: string;
  tags: readonly string[];
  href: string;
  gradient: string;
  image?: string;
};

export const projects: Project[] = [
  {
    key: "pocketflow",
    tags: ["Next.js", "TypeScript", "Recharts", "Tailwind CSS"],
    href: "https://github.com/atillagungor/pocketflowdemo",
    image: "/projects/pocketflow.png",
    gradient: "linear-gradient(135deg, #22c55e, #22d3ee)",
  },
  {
    key: "commitwrap",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "GitHub API"],
    href: "https://github.com/atillagungor/commitwrap",
    image: "/projects/commitwrap.png",
    gradient: "linear-gradient(135deg, #f59e0b, #ec4899)",
  },
  {
    key: "portfolio",
    tags: ["Next.js", "TypeScript", "Tailwind CSS"],
    href: "https://github.com/atillagungor/portfolio",
    gradient: "linear-gradient(135deg, #7c5cff, #22d3ee)",
  },
];