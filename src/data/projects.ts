// Project data configuration file
// Used to manage data for the project display page
import type { Project } from "@/components/features/projects/types";

export type { Project };

export const projectsData: Project[] = [
	{
		id: "computational-chemistry-tool",
		title: "Computational Chemistry Tool",
		description:
			"在 Win 下的 WSL2 平台（Ubuntu 22）使用的计算化学流程整合工具，整合了 Gromacs 分子动力学模拟等常用流程，个人使用请依据自己的数据进行修改。",
		image: "",
		category: "other",
		techStack: ["Gromacs", "RMSF", "Shell"],
		status: "completed",
		sourceCode: "https://github.com/heiehiehi/Computational_Chemistry_Tool",
		startDate: "2026-03-29",
		featured: true,
		tags: ["Gromacs", "计算化学"],
		showImage: false,
	},
];

export const getProjectStats = () => {
	const total = projectsData.length;
	const completed = projectsData.filter((p) => p.status === "completed").length;
	const inProgress = projectsData.filter(
		(p) => p.status === "in-progress",
	).length;
	const planned = projectsData.filter((p) => p.status === "planned").length;

	return {
		total,
		byStatus: {
			completed,
			inProgress,
			planned,
		},
	};
};

// Get projects by category
export const getProjectsByCategory = (category?: string) => {
	if (!category || category === "all") {
		return projectsData;
	}
	return projectsData.filter((p) => p.category === category);
};

// Get featured projects
export const getFeaturedProjects = () => {
	return projectsData.filter((p) => p.featured);
};

// Get all tech stacks
export const getAllTechStack = () => {
	const techSet = new Set<string>();
	projectsData.forEach((project) => {
		project.techStack.forEach((tech) => {
			techSet.add(tech);
		});
	});
	return Array.from(techSet).sort();
};
