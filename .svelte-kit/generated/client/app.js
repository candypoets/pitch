export { matchers } from './matchers.js';

export const nodes = [
	() => import('./nodes/0'),
	() => import('./nodes/1'),
	() => import('./nodes/2'),
	() => import('./nodes/3'),
	() => import('./nodes/4'),
	() => import('./nodes/5'),
	() => import('./nodes/6'),
	() => import('./nodes/7'),
	() => import('./nodes/8'),
	() => import('./nodes/9'),
	() => import('./nodes/10'),
	() => import('./nodes/11'),
	() => import('./nodes/12'),
	() => import('./nodes/13'),
	() => import('./nodes/14'),
	() => import('./nodes/15'),
	() => import('./nodes/16'),
	() => import('./nodes/17'),
	() => import('./nodes/18'),
	() => import('./nodes/19')
];

export const server_loads = [];

export const dictionary = {
		"/": [4],
		"/chat": [5,[2]],
		"/chat/dm/[npub]": [7,[2]],
		"/chat/group/[group_id]": [8,[2]],
		"/chat/new_dm": [9,[2]],
		"/chat/[...void]": [6,[2]],
		"/explore": [10,[3]],
		"/explore/clubs": [16,[3]],
		"/explore/club/[naddr]": [15,[3]],
		"/explore/login": [17,[3]],
		"/explore/match/[id]": [18,[3]],
		"/explore/player/[npub]": [19,[3]],
		"/explore/[...path]/wallet": [12,[3]],
		"/explore/[...path]/wallet/receive_cashu": [13,[3]],
		"/explore/[...path]/wallet/send_cashu": [14,[3]],
		"/explore/[...path]": [11,[3]]
	};

export const hooks = {
	handleError: (({ error }) => { console.error(error) }),
	
	reroute: (() => {}),
	transport: {}
};

export const decoders = Object.fromEntries(Object.entries(hooks.transport).map(([k, v]) => [k, v.decode]));
export const encoders = Object.fromEntries(Object.entries(hooks.transport).map(([k, v]) => [k, v.encode]));

export const hash = false;

export const decode = (type, value) => decoders[type](value);

export { default as root } from '../root.svelte';