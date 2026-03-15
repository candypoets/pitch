
// this file is generated — do not edit it


declare module "svelte/elements" {
	export interface HTMLAttributes<T> {
		'data-sveltekit-keepfocus'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-noscroll'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-preload-code'?:
			| true
			| ''
			| 'eager'
			| 'viewport'
			| 'hover'
			| 'tap'
			| 'off'
			| undefined
			| null;
		'data-sveltekit-preload-data'?: true | '' | 'hover' | 'tap' | 'off' | undefined | null;
		'data-sveltekit-reload'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-replacestate'?: true | '' | 'off' | undefined | null;
	}
}

export {};


declare module "$app/types" {
	type MatcherParam<M> = M extends (param : string) => param is (infer U extends string) ? U : string;

	export interface AppTypes {
		RouteId(): "/" | "/chat" | "/chat/dm" | "/chat/dm/[npub]" | "/chat/group" | "/chat/group/[group_id]" | "/chat/new_dm" | "/chat/[...void]" | "/explore" | "/explore/_post" | "/explore/clubs" | "/explore/club" | "/explore/club/[naddr]" | "/explore/login" | "/explore/match" | "/explore/match/[id]" | "/explore/player" | "/explore/player/[npub]" | "/explore/[...path]/wallet" | "/explore/[...path]/wallet/receive_cashu" | "/explore/[...path]/wallet/send_cashu" | "/explore/[...path]" | "/modals" | "/queries";
		RouteParams(): {
			"/chat/dm/[npub]": { npub: string };
			"/chat/group/[group_id]": { group_id: string };
			"/chat/[...void]": { void: string };
			"/explore/club/[naddr]": { naddr: string };
			"/explore/match/[id]": { id: string };
			"/explore/player/[npub]": { npub: string };
			"/explore/[...path]/wallet": { path: string };
			"/explore/[...path]/wallet/receive_cashu": { path: string };
			"/explore/[...path]/wallet/send_cashu": { path: string };
			"/explore/[...path]": { path: string }
		};
		LayoutParams(): {
			"/": { npub?: string; group_id?: string; void?: string; naddr?: string; id?: string; path?: string };
			"/chat": { npub?: string; group_id?: string; void?: string };
			"/chat/dm": { npub?: string };
			"/chat/dm/[npub]": { npub: string };
			"/chat/group": { group_id?: string };
			"/chat/group/[group_id]": { group_id: string };
			"/chat/new_dm": Record<string, never>;
			"/chat/[...void]": { void: string };
			"/explore": { naddr?: string; id?: string; npub?: string; path?: string };
			"/explore/_post": Record<string, never>;
			"/explore/clubs": Record<string, never>;
			"/explore/club": { naddr?: string };
			"/explore/club/[naddr]": { naddr: string };
			"/explore/login": Record<string, never>;
			"/explore/match": { id?: string };
			"/explore/match/[id]": { id: string };
			"/explore/player": { npub?: string };
			"/explore/player/[npub]": { npub: string };
			"/explore/[...path]/wallet": { path: string };
			"/explore/[...path]/wallet/receive_cashu": { path: string };
			"/explore/[...path]/wallet/send_cashu": { path: string };
			"/explore/[...path]": { path: string };
			"/modals": Record<string, never>;
			"/queries": Record<string, never>
		};
		Pathname(): "/" | "/chat" | `/chat/dm/${string}` & {} | `/chat/group/${string}` & {} | "/chat/new_dm" | `/chat/${string}` & {} | "/explore" | "/explore/clubs" | `/explore/club/${string}` & {} | "/explore/login" | `/explore/match/${string}` & {} | `/explore/player/${string}` & {} | `/explore/${string}/wallet` & {} | `/explore/${string}/wallet/receive_cashu` & {} | `/explore/${string}/wallet/send_cashu` & {} | `/explore/${string}` & {};
		ResolvedPathname(): `${"" | `/${string}`}${ReturnType<AppTypes['Pathname']>}`;
		Asset(): string & {};
	}
}