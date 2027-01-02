<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { navigateToPage } from "@utils/navigation-utils";
import { onMount } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import type { SearchResult } from "@/global";
import { announceStatus } from "@/utils/live-announcer";
import { ensurePagefind } from "@/utils/pagefind-loader";
import {
	createRequestGate,
	loadResultPage,
	type ResultLoader,
} from "@/utils/search-results";
import { url as formatUrl } from "@/utils/url-utils";

interface Props {
	title?: string;
	description?: string;
}

let { title = i18n(I18nKey.search), description = "" }: Props = $props();
let keyword = $state("");
let results = $state<SearchResult[]>([]);
let isSearching = $state(false);
let loadError = $state(false);
let pageError = $state(false);
let batch: AbortController | undefined;
let remaining = $state<ResultLoader<SearchResult>[]>([]);
let nextOffset = $state(0);
let activeIndex = $state(-1);
const PAGE_SIZE = 20;
const requests = createRequestGate();
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

const fakeResult: SearchResult[] = [
	{
		url: formatUrl("/"),
		meta: { title: "Dev Mode Search Result 1" },
		excerpt: "This is a <mark>mock</mark> result for development.",
	},
	{
		url: formatUrl("/"),
		meta: { title: "Dev Mode Search Result 2" },
		excerpt: "Pagefind only works in <mark>production</mark> build.",
	},
];

function cancelBatch() {
	const request = requests.invalidate();
	batch?.abort();
	batch = undefined;
	return request;
}

async function search() {
	const request = cancelBatch();
	const query = keyword.trim();
	results = [];
	remaining = [];
	nextOffset = 0;
	activeIndex = -1;
	loadError = false;
	pageError = false;
	isSearching = Boolean(query);
	if (!query) return;
	announceStatus(i18n(I18nKey.searchLoading));
	const controller = new AbortController();
	batch = controller;
	try {
		if (import.meta.env.PROD) {
			await ensurePagefind();
			if (!requests.isCurrent(request)) return;
			const response = await window.pagefind.search(query);
			if (!requests.isCurrent(request)) return;
			const page = await loadResultPage(
				response.results,
				0,
				PAGE_SIZE,
				4,
				controller.signal,
			);
			if (!requests.isCurrent(request)) return;
			remaining = response.results;
			nextOffset = page.length;
			results = page;
			const totalCount = remaining.length;
			if (totalCount > 0) {
				announceStatus(
					i18n(I18nKey.searchResultsCount).replace(
						"{count}",
						String(totalCount),
					),
				);
			} else {
				announceStatus(i18n(I18nKey.searchNoResults));
			}
		} else {
			results = fakeResult.filter(
				(item) =>
					item.excerpt.toLowerCase().includes(query.toLowerCase()) ||
					item.meta.title.toLowerCase().includes(query.toLowerCase()),
			);
			if (results.length > 0) {
				announceStatus(
					i18n(I18nKey.searchResultsCount).replace(
						"{count}",
						String(results.length),
					),
				);
			} else {
				announceStatus(i18n(I18nKey.searchNoResults));
			}
		}
	} catch (error) {
		if (requests.isCurrent(request)) {
			loadError = true;
			console.warn("Search failed:", error);
		}
	} finally {
		if (requests.isCurrent(request)) {
			isSearching = false;
			batch = undefined;
		}
	}
}

async function loadMore() {
	if (isSearching || nextOffset >= remaining.length) return;
	const request = cancelBatch();
	const controller = new AbortController();
	batch = controller;
	pageError = false;
	isSearching = true;
	try {
		const page = await loadResultPage(
			remaining,
			nextOffset,
			PAGE_SIZE,
			4,
			controller.signal,
		);
		if (!requests.isCurrent(request)) return;
		results = [...results, ...page];
		nextOffset += page.length;
	} catch (error) {
		if (requests.isCurrent(request)) {
			pageError = true;
			console.warn("Search pagination failed:", error);
		}
	} finally {
		if (requests.isCurrent(request)) {
			isSearching = false;
			batch = undefined;
		}
	}
}

onMount(() => {
	keyword = new URLSearchParams(window.location.search).get("q") || "";
	if (keyword.trim()) void search();
	return () => {
		clearTimeout(debounceTimer);
		cancelBatch();
	};
});

function handleInput() {
	cancelBatch();
	clearTimeout(debounceTimer);
	results = [];
	remaining = [];
	nextOffset = 0;
	activeIndex = -1;
	isSearching = false;
	loadError = false;
	pageError = false;
	if (keyword.trim()) debounceTimer = setTimeout(search, 300);
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key === "ArrowDown") {
		if (results.length > 0) {
			event.preventDefault();
			activeIndex = (activeIndex + 1) % results.length;
			const target = document.querySelector<HTMLElement>(
				`[data-advanced-search-item="${activeIndex}"]`,
			);
			target?.scrollIntoView({ block: "nearest" });
		}
		return;
	}
	if (event.key === "ArrowUp") {
		if (results.length > 0) {
			event.preventDefault();
			activeIndex = activeIndex <= 0 ? results.length - 1 : activeIndex - 1;
			const target = document.querySelector<HTMLElement>(
				`[data-advanced-search-item="${activeIndex}"]`,
			);
			target?.scrollIntoView({ block: "nearest" });
		}
		return;
	}
	if (event.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
		event.preventDefault();
		navigateToPage(results[activeIndex].url);
		return;
	}
	if (event.key === "Escape") {
		activeIndex = -1;
	}
}
</script>

<div class="card-base px-0 py-4 sm:px-6 sm:py-6 md:px-9 md:py-6 mb-4 rounded-(--radius-large)">
    <!-- Title Section -->
    <div class="mb-4">
        <div class="flex items-center gap-3 mb-3">
            <div class="h-8 w-8 rounded-lg bg-(--primary) flex items-center justify-center text-(--primary-fg) shrink-0">
                <Icon icon="material-symbols:search" class="text-[1.5rem]"></Icon>
            </div>
            <h1 class="text-2xl sm:text-3xl font-bold text-90">
                {title}
            </h1>
        </div>
        {#if description}
            <p class="text-base text-50 leading-relaxed">
                {description}
            </p>
        {/if}
    </div>

    <!-- Search Bar -->
    <div class="relative flex">
        <div class="relative flex-1 min-w-0">
            <div class="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Icon icon="material-symbols:search" class="text-2xl text-50" />
            </div>
            <input
                type="text"
                class="block w-full p-3.5 sm:p-4 pl-10 text-base sm:text-sm bg-transparent border border-black/10 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-(--primary) focus:border-(--primary) hover:border-black/20 dark:hover:border-white/20 text-75 placeholder:opacity-50 transition-colors outline-hidden"
                placeholder={i18n(I18nKey.search)}
                aria-label={i18n(I18nKey.search)}
                bind:value={keyword}
                oninput={handleInput}
                onkeydown={handleKeydown}
            >
        </div>
    </div>
</div>

<div class="grid grid-cols-1 gap-4">
    <!-- Results Area -->
    <div>
        {#if loadError}
            <div class="card-base px-0 py-6 sm:p-10 text-center text-50 rounded-(--radius-large)" role="alert">
                <p>{i18n(I18nKey.searchUnavailable)}</p>
                <button class="btn-plain rounded-sm px-4 py-2 mt-3" onclick={search}>{i18n(I18nKey.searchRetry)}</button>
            </div>
        {:else if isSearching && results.length === 0}
            <div class="flex justify-center py-10">
                <Icon icon="svg-spinners:ring-resize" class="text-4xl text-(--primary)" />
            </div>
        {:else if results.length > 0}
            <div class="space-y-2 sm:space-y-4">
                {#each results as result, idx}
                    <div
                        data-advanced-search-item={idx}
                        aria-selected={idx === activeIndex}
                        class:ring-2={idx === activeIndex}
                        class:ring-(--primary)={idx === activeIndex}
                        class="card-base px-0 py-4 sm:p-6 block rounded-(--radius-large) border-b border-(--line-divider) sm:border-b-0 transition"
                    >
                        <a href={result.url} class="block group" onmouseenter={() => (activeIndex = idx)}>
                            <h2 class="mb-2 text-xl sm:text-2xl font-bold tracking-tight text-90 group-hover:text-(--primary) transition-colors break-words">
                                {@html result.meta.title}
                            </h2>
                            <p class="font-normal text-75 break-words">
                                {@html result.excerpt}
                            </p>
                        </a>
                    </div>
                {/each}
            </div>
            {#if pageError}
                <div class="card-base p-6 mt-4 text-center text-50 rounded-(--radius-large)" role="alert">
                    <p>{i18n(I18nKey.searchPageUnavailable)}</p>
                    <button class="btn-plain rounded-lg px-4 py-2 mt-3" disabled={isSearching} onclick={loadMore}>{i18n(I18nKey.searchRetryPage)}</button>
                </div>
            {:else if nextOffset < remaining.length}
                <button class="btn-plain rounded-lg px-4 py-3 mt-4" disabled={isSearching} onclick={loadMore}>
                    {isSearching ? i18n(I18nKey.searchLoading) : i18n(I18nKey.searchViewMore).replace("{count}", String(remaining.length - nextOffset))}
                </button>
            {/if}
        {:else if keyword.trim()}
            <div class="card-base p-10 text-center text-50 rounded-(--radius-large)">
                {i18n(I18nKey.searchNoResults)}
            </div>
        {:else}
             <div class="card-base p-10 text-center text-50 rounded-(--radius-large)">
                {i18n(I18nKey.searchTypeSomething)}
            </div>
        {/if}
    </div>
</div>

<style>
    /* 关键字高亮效果 - 主题色 */
    :global(mark) {
        background: transparent;
        color: var(--primary);
        font-weight: 600;
        padding: 0 0.1em;
    }
</style>