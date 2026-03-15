<script lang="ts">
  import "src/app.css";
  import { onMount, tick } from "svelte";
  import { page } from "$app/stores";

  import { pubkey, initAuth } from "src/stores";
  import { dimensions, viewport, isMobile } from "src/controller/viewport";
  import { carouselAnimator } from "src/controller/carousel";
  import {
    setupPagerAnimators,
    updatePagerAnimatorsViewport,
  } from "src/controller/pager";
  import { goBack, goToRoot, go } from "src/routes/modals/modal";

  import MobileNav from "src/components/MobileNav.svelte";
  import DesktopNav from "src/components/DesktopNav.svelte";

  // Set up pager animators
  setupPagerAnimators($viewport, goBack, goToRoot);

  // Carousel configuration
  let scroller: HTMLElement;
  let carouselItems: HTMLElement[] = [];
  let carouselInitialized = false;

  $: scrollerWidth = scroller?.clientWidth || $viewport.vw * 100;

  // Handle auth from localStorage
  onMount(() => {
    initAuth();

    // Check session after a short delay to allow stores to hydrate
    setTimeout(() => {
      checkSession();
    }, 100);

    setViewport();

    const savedTheme = localStorage.getItem("theme");
    if (savedTheme) {
      document
        .getElementsByTagName("html")[0]
        .setAttribute("data-theme", savedTheme);
    }

    window.addEventListener("resize", setViewport);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", setViewport);
    }

    return () => {
      window.removeEventListener("resize", setViewport);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", setViewport);
      }
    };
  });

  function setViewport() {
    document.documentElement.style.setProperty(
      "--vh",
      `${window.innerHeight * 0.01}px`,
    );
    document.documentElement.style.setProperty(
      "--vw",
      `${document.documentElement.clientWidth * 0.01}px`,
    );
    $dimensions.width = window.innerWidth;
    $dimensions.height = window.innerHeight;
    updatePagerAnimatorsViewport($viewport);
  }

  // Handle keyboard navigation
  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      const pathname = $page.url.pathname;
      const pathParts = pathname.split("/").filter(Boolean);
      if (pathParts.length >= 2) {
        goBack();
      }
    } else if (e.key === "ArrowLeft") {
      carouselAnimator.navigateLeft();
    } else if (e.key === "ArrowRight") {
      carouselAnimator.navigateRight();
    }
  }

  onMount(() => {
    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  });

  // Initialize carousel when scroller is available
  $: if (scroller && !carouselInitialized) {
    carouselInitialized = true;
    tick().then(() => {
      if (!scroller) return;
      carouselItems = Array.from(scroller.querySelectorAll(".carousel-item"));
      if (carouselItems.length === 0) {
        carouselInitialized = false;
        return;
      }
      carouselAnimator.updateScrollerWidth(scrollerWidth);
      carouselAnimator.setItems(carouselItems);
      carouselAnimator.syncToUrl($page.url.pathname, 0, $isMobile);
    });
  }

  // Sync carousel to URL changes
  $: carouselAnimator.syncToUrl($page.url.pathname, 300, $isMobile);

  // Touch handling
  function handleTouchStart(e: TouchEvent) {
    carouselAnimator?.handleTouchStart(e);
  }

  function handleTouchMove(e: TouchEvent) {
    carouselAnimator?.handleTouchMove(e, $isMobile);
  }

  function handleTouchEnd(e: TouchEvent) {
    carouselAnimator?.handleTouchEnd(e, $isMobile);
  }

  // Get store references
  const currentIndexStore = carouselAnimator.currentIndex;

  // Check if user needs to login
  function checkSession() {
    const savedPubkey = localStorage.getItem("pitch_pubkey");
    const currentPath = $page.url.pathname;

    // If no pubkey and not already on login page, redirect to login
    if (!savedPubkey && !currentPath.includes("/login")) {
      // Only redirect on initial load, not during navigation
      if (currentPath === "/explore" || currentPath === "/") {
        go("login");
      }
    }
  }
</script>

<!-- Desktop Navigation -->
<DesktopNav />

<!-- Mobile Navigation -->
<MobileNav />

<!-- Carousel Container -->
<div
  class="carousel-container"
  bind:this={scroller}
  on:touchstart={handleTouchStart}
  on:touchmove={handleTouchMove}
  on:touchend={handleTouchEnd}
>
  {#each carouselAnimator.getActiveRoutes() as feed, index (feed.id)}
    <div
      class="carousel-item w-[100vw] h-full will-change-transform"
      class:carousel-item-explore={feed.id === "explore"}
      class:carousel-item-chat={feed.id === "chat"}
    >
      <div class="w-full h-full relative overflow-hidden">
        {#if feed.id === "explore"}
          <slot />
        {:else if feed.id === "chat"}
          <slot />
        {/if}
      </div>
    </div>
  {/each}
</div>

<style>
  .carousel-container {
    transform-style: preserve-3d;
    perspective: 1000px;
    backface-visibility: hidden;
    overflow: hidden;
    user-select: none;
    transform: translateZ(0);
    position: relative;
    height: 100vh;
    width: 100vw;
  }

  .carousel-item {
    transform-origin: center center;
    contain: layout style;
    backface-visibility: hidden;
    position: absolute;
    top: 0;
    left: 0;
    height: 100vh;
    width: 100vw;
  }
</style>
