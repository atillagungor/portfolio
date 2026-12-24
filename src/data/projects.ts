export type Project = {
  key: string;
  tags: readonly string[];
  href: string;
  image?: string;
};

export const projects: Project[] = [
  {
    key: "pocketflow",
    tags: ["Next.js", "TypeScript", "Recharts", "Tailwind CSS"],
    href: "https://github.com/atillagungor/pocketflowdemo",
    image: "/projects/pocketflow.png",
  },
  {
    key: "commitwrap",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "GitHub API"],
    href: "https://github.com/atillagungor/commitwrap",
    image: "/projects/commitwrap.png",
  },
  {
    key: "portfolio",
    tags: ["Next.js", "TypeScript", "Three.js", "Tailwind CSS"],
    href: "https://github.com/atillagungor/portfolio",
  },
];