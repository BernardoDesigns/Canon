"use client";
/**
 * next/link's component, typed correctly under this repo's NodeNext settings.
 * NodeNext reads next/link as CommonJS, so a default import types as the whole
 * module; bundlers (Next, Vite) hand over the component itself. This picks the
 * component either way.
 */
import NextLinkModule from "next/link.js";

type LinkComponent = (typeof NextLinkModule)["default"];
const mod = NextLinkModule as unknown as { default?: LinkComponent } & LinkComponent;

export const Link: LinkComponent = mod.default ?? mod;
