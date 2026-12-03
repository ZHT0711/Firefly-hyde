/** Preserve external destinations and query/hash bytes; prefix local routes once. */
export function withBasePath(destination: string, base: string): string {
	if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(destination)) return destination;
	const boundary = destination.search(/[?#]/);
	const pathname = boundary < 0 ? destination : destination.slice(0, boundary);
	const suffix = boundary < 0 ? "" : destination.slice(boundary);
	const normalized = `/${pathname.replace(/^\/+/, "").replace(/\/+/g, "/")}`;
	const prefix = `/${base.split("/").filter(Boolean).join("/")}`.replace(
		/\/$/,
		"",
	);
	const prefixed =
		!prefix || normalized === prefix || normalized.startsWith(`${prefix}/`)
			? normalized
			: prefix + normalized;
	return prefixed + suffix;
}
