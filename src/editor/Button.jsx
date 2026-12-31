export function icon(name) {
  return {
    'data-icon': name,
    style: { '--icon': `url("${import.meta.env.BASE_URL}icons/${name}.svg")` },
  }
}

export function Button({ name, title, ...props }) {
  return <button {...icon(name)} title={title} aria-label={title} {...props} />
}
