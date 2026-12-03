import Icon from '../components/Icons.jsx';
import { T } from '../content/ContentProvider.jsx';

const ICONOS = ['truck', 'shield', 'headset'];

export default function Benefits() {
  return (
    <section className="vc-benefits" aria-label="Beneficios">
      <ul>
        {ICONOS.map((icono, i) => (
          <li key={icono}>
            <Icon name={icono} />
            <div><strong><T k={`beneficios.${i + 1}.titulo`} /></strong><span><T k={`beneficios.${i + 1}.texto`} /></span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
