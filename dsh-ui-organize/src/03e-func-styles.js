/* Skin for the settings page: square cards with corner brackets, chamfered code tags, monospace numbers,
   a frosted tab bar, one accent blue and one danger red. README 外观口径 records that this is our own
   reading of a few weak web articles, not an established style spec. */
const FUNC_CSS_TEXT = `
.dx-config{--dx-mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Liberation Mono",monospace}
.dx-config .dx-tabs{position:sticky;top:0;z-index:3;gap:0;padding:0;margin-top:2px;border:0;border-bottom:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:0;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2,#fff) 84%,transparent);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2)}
.dx-config .dx-tab{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;height:38px;padding:0 16px;border-radius:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:13.5px;font-weight:500;box-shadow:none}
.dx-config .dx-tab:hover{color:var(--dsw-alias-label-primary,#0f1115)}
.dx-config .dx-tab[aria-selected='true']{background:transparent;color:var(--dsw-alias-label-primary,#0f1115);box-shadow:inset 0 -2px 0 var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-tab-code{font-family:var(--dx-mono,monospace);font-size:11px;letter-spacing:.06em;color:var(--dsw-alias-label-tertiary,#8a8f98)}
.dx-config .dx-tab[aria-selected='true'] .dx-tab-code{color:var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card{position:relative;margin-top:10px;padding:14px 16px 14px 18px;border-radius:2px;background:var(--dsw-alias-bg-layer-2,#fff)}
.dx-config .dx-card::before,.dx-config .dx-card::after{content:'';position:absolute;width:9px;height:9px;pointer-events:none;border:0 solid color-mix(in srgb,var(--dsw-alias-label-tertiary,#8a8f98) 55%,transparent)}
.dx-config .dx-card::before{top:-1px;left:-1px;border-top-width:1.5px;border-left-width:1.5px}
.dx-config .dx-card::after{right:-1px;bottom:-1px;border-right-width:1.5px;border-bottom-width:1.5px}
.dx-config .dx-card h3{gap:8px;padding-right:120px}
.dx-config .dx-card-ico{width:16px;height:16px;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98))}
.dx-config .dx-card-ico .dx-svg{width:16px;height:16px;stroke-width:1.5}
.dx-config .dx-card-title{font-size:14.5px;font-weight:600;letter-spacing:.01em}
.dx-config .dx-card-code,.dx-config .dx-card-meta{position:absolute;top:13px;display:inline-flex;align-items:center;height:18px;padding:0 8px 0 6px;font-family:var(--dx-mono,monospace);font-size:11px;font-weight:500;letter-spacing:.06em;line-height:1;white-space:nowrap;clip-path:polygon(0 0,calc(100% - 6px) 0,100% 6px,100% 100%,0 100%)}
.dx-config .dx-card-code{right:12px;color:var(--dsw-alias-label-tertiary,#8a8f98);background:color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 60%,transparent)}
.dx-config .dx-card-meta{right:46px;color:var(--dsw-alias-state-business-primary,#4176e6);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 10%,transparent);font-variant-numeric:tabular-nums}
.dx-config .dx-card.dx-card-accent{background:var(--dsw-alias-bg-layer-2,#fff);border-color:var(--dsw-alias-border-l3,#0000001f);box-shadow:inset 2px 0 0 var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card.dx-card-danger{box-shadow:inset 2px 0 0 var(--dsw-alias-state-error-primary,#d93026)}
.dx-config .dx-card.dx-card-accent .dx-card-ico{background:transparent;color:var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card.dx-card-danger .dx-card-ico{background:transparent;color:var(--dsw-alias-state-error-primary,#d93026)}
.dx-config .dx-btn{border-radius:2px}
.dx-config .dx-width-number{font-family:var(--dx-mono,monospace)}
.dx-config .dx-width-unit{font-family:var(--dx-mono,monospace);font-style:italic;font-size:11px;letter-spacing:.04em}
.dx-config .dx-config-footer{font-family:var(--dx-mono,monospace);font-size:11px;letter-spacing:.06em}
@media (prefers-reduced-motion:reduce){.dx-config .dx-tab{transition:none}}
`;
