const columns = [
  ['demand', 'd', 'Consumo base previsto', 'kWh'],
  ['renewable', 'r', 'Produzione fotovoltaica prevista', 'kWh per 1 kW installato'],
  ['purchase_tariffs', 'pacq', 'Tariffa di acquisto', '€/kWh'],
  ['sale_tariffs', 'pvend', 'Tariffa di vendita', '€/kWh'],
] as const

export const profileLabels = Object.fromEntries(
  columns.flatMap(([field, parameter, title, unit]) =>
    [field, parameter].map(key => [key, `${title} (${unit})`])
  )
)

export function ProfileHeader() {
  return <thead><tr>
    <th scope="col">Periodo</th>
    {columns.map(([field, , title, unit]) =>
      <th key={field} scope="col">{title}<br/><small>{unit}</small></th>
    )}
  </tr></thead>
}
