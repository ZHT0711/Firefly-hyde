import type {
	NavBarConfig,
	NavBarLink,
	NavBarSearchConfig,
} from "../types/navBarConfig";
import { NavBarSearchMethod } from "../types/navBarConfig";

export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};

const links: NavBarLink[] = [
	{ name: "文章", url: "/archive/" },
	{ name: "关于", url: "/about/" },
	{
		name: "GitHub",
		url: "https://github.com/ZHT0711",
		external: true,
	},
];

export const navBarConfig: NavBarConfig = { links };
