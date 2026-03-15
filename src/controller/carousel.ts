// Carousel Controller - Simplified CarouselAnimator instance

import { CarouselAnimator } from '../lib/carousel/CarouselAnimator';

// Default routes for Pitch (2-pane: explore, chat)
export const carouselAnimator = new CarouselAnimator();

// Set up the 2-pane routes
carouselAnimator['activeRoutes'] = [
	{ route: '/explore', id: 'explore', label: 'Explore' },
	{ route: '/chat', id: 'chat', label: 'Chat' }
];
