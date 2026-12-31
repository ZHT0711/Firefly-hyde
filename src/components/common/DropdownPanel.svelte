<script lang="ts">
/**
 * 公共下拉面板组件 (Svelte 5 版本)
 * 用于壁纸切换、亮暗色切换等下拉面板
 */
import type { Snippet } from "svelte";

interface Props {
	class?: string;
	children?: Snippet;
}

let { class: className = "", children, ...restProps }: Props = $props();

function handleKeydown(event: KeyboardEvent) {
	if (
		event.key !== "ArrowDown" &&
		event.key !== "ArrowUp" &&
		event.key !== "Home" &&
		event.key !== "End"
	) {
		return;
	}

	const container = event.currentTarget;
	if (!(container instanceof HTMLElement)) return;

	const items = Array.from(
		container.querySelectorAll<HTMLElement>('[role="menuitem"]'),
	).filter(
		(item) =>
			!item.hasAttribute("disabled") &&
			item.getAttribute("aria-disabled") !== "true",
	);
	if (items.length === 0) return;

	const currentIndex = items.indexOf(document.activeElement as HTMLElement);
	let nextIndex = 0;
	if (event.key === "Home") {
		nextIndex = 0;
	} else if (event.key === "End") {
		nextIndex = items.length - 1;
	} else if (event.key === "ArrowDown") {
		nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
	} else if (event.key === "ArrowUp") {
		nextIndex =
			currentIndex === -1
				? items.length - 1
				: (currentIndex - 1 + items.length) % items.length;
	}

	event.preventDefault();
	items[nextIndex]?.focus();
}
</script>

<div class={`float-panel p-2 ${className}`.trim()} role="none" onkeydown={handleKeydown} {...restProps}>
	{#if children}
		{@render children()}
	{/if}
</div>
