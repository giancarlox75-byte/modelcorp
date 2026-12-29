"use client";

/**
 * Put this between <main> and a layout's children. If a page's code arrives late, React loses its
 * place when the children sit directly in an element, and redraws the whole page (error 418).
 */
export const Slot = ({ children }: { children: React.ReactNode }) => children;
