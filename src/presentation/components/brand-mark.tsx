export function FinnWordmark(props: { class?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 64 10"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      class={props.class ?? 'h-3.5 w-auto shrink-0 text-(--ui-foreground)'}
    >
      <path
        d="M0 10V0H17.4609V3.31429H4.36524V4.48571H15.9402V7.51429H4.36524V10H0Z"
        fill="currentColor"
      />
      <path
        d="M18.3394 10V6.68571H23.6733V3.31429H18.3394V0H32.5633V3.31429H27.2293V6.68571H32.5633V10H18.3394Z"
        fill="currentColor"
      />
      <path
        d="M50.9043 0.0353455V0H50.848L50.9043 0.0353455Z"
        fill-rule="evenodd"
        clip-rule="evenodd"
        fill="currentColor"
      />
      <path
        d="M46.5954 10L46.5391 9.96465V10H46.5954Z"
        fill-rule="evenodd"
        clip-rule="evenodd"
        fill="currentColor"
      />
      <path
        d="M33.4433 0V10H37.8086V4.48571L46.5391 9.96465L46.5954 10H50.9043V4.48571L59.6911 10H64V0H59.6348V5.51429L50.9043 0.0353455L50.848 0H46.5391V5.51429L37.7523 0H33.4433Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function FinnLogomark(props: { class?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 18 10"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      class={props.class ?? 'h-3 w-auto shrink-0 text-(--ui-foreground)'}
    >
      <path d="M0 10V0H18V3.31429H4.5V4.48571H16.4323V7.51429H4.5V10H0Z" fill="currentColor" />
    </svg>
  );
}

export function GoogleLogo(props: { class?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" class={props.class ?? 'size-4 shrink-0'}>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}
