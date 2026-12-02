// Contenido de las guías: la inicial (fase 0) y la de cada fase que se desbloquea.
// Los números salen de balance.ts para que los textos no se queden viejos si cambia el balance.
import type { ReactNode } from 'react';
import { B } from '../../engine/balance';
import { money } from '../../engine/format';

export interface Step {
  title: string;
  art: string;
  alt: string;
  body: ReactNode;
}

const Key = ({ children }: { children: ReactNode }) => <span className="text-amber">{children}</span>;

const START: Step[] = [
  {
    title: 'Bienvenida a OwnAI',
    art: 'welcome',
    alt: 'La fundadora en su garaje, con una bombilla encima',
    body: (
      <>
        <p className="m-0">Tienes un garaje, un portátil y una idea brillante: montar una empresa de inteligencia artificial.</p>
        <p className="m-0">El pequeño problema es que todavía no tienes inteligencia artificial.</p>
        <p className="m-0 text-muted">
          Tu objetivo: pasar del garaje a laboratorio frontera, tener contentos a los inversores con <Key>hype</Key> y decidir cómo acaba todo esto.
        </p>
      </>
    ),
  },
  {
    title: 'Fase 0: la IA eres tú',
    art: 'inbox',
    alt: 'La fundadora tecleando mientras llegan bocadillos de chat',
    body: (
      <>
        <p className="m-0">
          La gente manda preguntas a tu "IA". En realidad las contestas tú. Abre el <Key>Ordenador</Key>, entra en la <Key>Bandeja</Key> y pulsa{' '}
          <Key>Responder prompt</Key>: cada respuesta te da dinero y reputación.
        </p>
        <p className="m-0 text-muted">
          Cada prompt caduca a los {B.PROMPT_TTL} s y, si se te escapa, baja la reputación. Con el <Key>precio por prompt</Key> eliges entre cobrar más o que lleguen más.
        </p>
      </>
    ),
  },
  {
    title: 'Que trabajen otros',
    art: 'team',
    alt: 'Tres anotadores en una mesa con portátiles',
    body: (
      <>
        <p className="m-0">
          Contrata <Key>anotadores</Key>: responden por ti mientras tú haces cosas de CEO. Cobran cada segundo, aunque no haya trabajo. El <Key>marketing</Key> trae más prompts.
        </p>
        <p className="m-0 text-muted">
          Cuando hayas ganado {money(B.ANGEL_UNLOCK_EARNED)}, podrás hacer un pitch a <Key>inversores ángel</Key>. Pero con gente mirando, alguien podría descubrir que tu IA come
          bocadillos.
        </p>
      </>
    ),
  },
  {
    title: 'Tu primera GPU',
    art: 'gpu',
    alt: 'Una tarjeta gráfica sobre una mesa, con estrellitas',
    body: (
      <>
        <p className="m-0">
          Con {money(B.FIRST_GPU_COST)} compra una <Key>GPU de segunda mano</Key> en la mesa de GPUs. Ahí empieza lo serio, o casi:
        </p>
        <ul className="m-0 pl-5 flex flex-col gap-1 text-[13px]">
          <li>
            <Key>Fase 1 · Garaje:</Key> elige un nicho, entrena tu modelo y consigue usuarios de pago.
          </li>
          <li>
            <Key>Fase 2 · Scale-up:</Key> preentrena modelos, abre una API, vende por varios canales y sobrevive a la junta cada trimestre.
          </li>
          <li>
            <Key>Fase 3 · Laboratorio frontera:</Key> centros de datos, energía, chips propios y regulación. Tú decides el final.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: 'Cómo se juega',
    art: 'phases',
    alt: 'Cuatro bloques cada vez más altos: garaje, oficina, centro de datos y una interrogación',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          Pincha en los objetos de la escena o en los botones de abajo para abrir cada <Key>estación</Key>.
        </li>
        <li>
          Arriba tienes tu <Key>dinero</Key> y lo que ganas (o quemas) cada segundo.
        </li>
        <li>
          Las palabras <span className="underline decoration-dotted decoration-line-2 underline-offset-2">subrayadas con puntos</span> tienen explicación: pasa el ratón por
          encima o mantén pulsado.
        </li>
        <li>Arrastra para mover la vista y usa la rueda para acercarte. También valen las flechas y WASD.</li>
        <li className="text-muted">La partida se guarda sola. Puedes volver a ver esto con el botón ? de arriba.</li>
      </ul>
    ),
  },
];

const PHASE1: Step[] = [
  {
    title: 'Fase 1 · Garaje',
    art: 'gpu',
    alt: 'Una GPU de segunda mano sobre la mesa, con estrellitas',
    body: (
      <>
        <p className="m-0">Tienes tu primera GPU. Ya puedes entrenar un modelo de verdad: pequeño, pero tuyo.</p>
        <p className="m-0">
          La bandeja y los anotadores siguen funcionando, y ahora además dejan <Key>datos limpios</Key> para entrenar.
        </p>
        <p className="m-0 text-muted">
          Meta de la fase: llegar a <Key>{B.SERIES_A_USERS.toLocaleString('es-ES')} usuarios de pago</Key>. Entonces llega la Serie A con {money(B.SERIES_A_AMOUNT)}.
        </p>
      </>
    ),
  },
  {
    title: 'Elige nicho y entrena',
    art: 'product',
    alt: 'La puerta del garaje con un cartel de producto delante',
    body: (
      <>
        <p className="m-0">
          En la puerta del garaje, <Key>Producto</Key>, eliges tu nicho: dentistas, abogados, astrólogos… Nadie ha dicho que tenga que ser útil.
        </p>
        <p className="m-0">
          En la mesa de <Key>GPUs</Key> preparas el entrenamiento: cuántos tokens usas y cuántas <Key>épocas</Key>. Con 3 épocas sale lo mejor; con más, el modelo se aprende los
          datos de memoria y empeora.
        </p>
        <p className="m-0 text-muted">Cuanta más capacidad tenga el modelo, más usuarios querrán pagar por él.</p>
      </>
    ),
  },
  {
    title: 'Datos, ideas y GPUs',
    art: 'dataIdeas',
    alt: 'Cajas de datos apiladas y una pizarra llena de ideas',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          <Key>Datos:</Key> consigue más tokens. Scrapear sale barato pero puede acabar en demanda; con licencia, duermes tranquilo.
        </li>
        <li>
          <Key>Investigación:</Key> los investigadores generan ideas para mejoras. Los <Key>checkpoints</Key> evitan perderlo todo si un entrenamiento falla.
        </li>
        <li>
          <Key>GPUs:</Key> compra más o alquílalas en la nube, y decide cuántas entrenan y cuántas sirven a los usuarios.
        </li>
      </ul>
    ),
  },
  {
    title: 'Usuarios de pago',
    art: 'users',
    alt: 'Cinco usuarios con el móvil y monedas encima',
    body: (
      <>
        <p className="m-0">
          Cada usuario paga cada segundo, pero hay que <Key>servirlo</Key>: si no dejas GPUs para inferencia, se queda esperando y no llegan más.
        </p>
        <p className="m-0 text-muted">
          La <Key>reputación</Key> multiplica cuántos usuarios llegan. Responder bien y a buen precio sigue importando.
        </p>
      </>
    ),
  },
];

const PHASE2: Step[] = [
  {
    title: 'Fase 2 · Scale-up',
    art: 'campus',
    alt: 'El campus: oficinas con gente y un centro de datos con racks',
    body: (
      <>
        <p className="m-0">Con la Serie A te mudas a un campus: oficinas a la izquierda y un centro de datos a la derecha. Cada sala es una estación.</p>
        <p className="m-0">
          Ojo: desde ahora el dinero puede bajar de cero. <Key>{B.END_BANKRUPT_SECONDS} s seguidos en negativo</Key> y se acabó la partida.
        </p>
        <p className="m-0 text-muted">
          Meta de la fase: una valoración de <Key>{money(B.PHASE3_VALUATION)}</Key>, o lanzar un modelo que esté entre los {B.TOP_N_FOR_PHASE3} mejores.
        </p>
      </>
    ),
  },
  {
    title: 'Preentrena tus modelos',
    art: 'pretrain',
    alt: 'Racks de servidores y una pantalla con la curva de pérdida bajando',
    body: (
      <>
        <p className="m-0">
          En <Key>Modelos</Key> (la sala de control) entrenas desde cero: eliges el tamaño (<Key>N</Key>) y los datos (<Key>D</Key>). La regla de Chinchilla dice que lo
          óptimo es D ≈ 20·N.
        </p>
        <p className="m-0">
          Ajusta la <Key>amabilidad</Key> entre 60 y 75: muy borde da escándalos y muy complaciente rechaza peticiones normales. Cuando acabe, <Key>lánzalo</Key>.
        </p>
        <p className="m-0 text-muted">En Computación compras GPUs de centro de datos. Más GPUs = entrenar más rápido y servir más.</p>
      </>
    ),
  },
  {
    title: 'Vende por tres canales',
    art: 'channels',
    alt: 'Un móvil gigante con un chat, banderas de proveedores de nube y un cartel de API',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          <Key>Negocio:</Key> tu API cobra por millón de tokens. Más barata, más demanda. Ahí también firmas contratos enterprise.
        </li>
        <li>
          <Key>App de chat:</Key> suscripciones de usuarios normales. Muchos usuarios, mucha capacidad.
        </li>
        <li>
          <Key>Partners:</Key> los proveedores de nube revenden tu modelo si les das servicio.
        </li>
        <li className="text-muted">
          En <Key>Reparto de capacidad</Key> decides qué canal se atiende primero cuando no llegas a todo.
        </li>
      </ul>
    ),
  },
  {
    title: 'Hype, rondas y junta',
    art: 'board',
    alt: 'La junta de traje delante de una gráfica que sube',
    body: (
      <>
        <p className="m-0">
          El <Key>hype</Key> sube la demanda y la valoración. Prometer lo sube aún más, pero también la <Key>expectativa</Key>: si lanzas por debajo, lo pagas.
        </p>
        <p className="m-0">
          Cada trimestre ({Math.round(B.QUARTER_SECONDS / 60)} min) la <Key>junta</Key> revisa tu ARR y tu capacidad. Si no llegas, tendrás que elegir cómo salir del paso.
        </p>
        <p className="m-0 text-muted">En RRHH contratas investigadores, y en Analytics ves de dónde sale cada euro. Las rondas dan caja a cambio de un trozo de empresa.</p>
      </>
    ),
  },
];

const PHASE3: Step[] = [
  {
    title: 'Fase 3 · Laboratorio frontera',
    art: 'datacenter',
    alt: 'Un centro de datos lleno de racks, con un rayo de energía',
    body: (
      <>
        <p className="m-0">Ya eres un laboratorio frontera. Ahora tus problemas se miden en megavatios.</p>
        <p className="m-0">
          En <Key>Computación</Key> construyes <Key>centros de datos</Key> para tener sitio para más GPUs, y les das <Key>energía</Key>: red eléctrica (rápida y cara),
          solar o nuclear (lentas y baratas). Sin megavatios, las GPUs se apagan.
        </p>
        <p className="m-0 text-muted">Con I+D de chips propios, cada GPU sale más barata y rinde más.</p>
      </>
    ),
  },
  {
    title: 'Más allá de 100',
    art: 'datacenter',
    alt: 'Un centro de datos lleno de racks, con un rayo de energía',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          La capacidad ya no se para en 100. Con modelos más grandes que los de la Fase 2 aparecen <Key>habilidades emergentes</Key>: cada vez que duplicas el
          cómputo de un entrenamiento, el modelo gana bastantes puntos.
        </li>
        <li>
          La <Key>AGI</Key> está en {B.END_AGI_CAP}. Los rivales también montan centros de datos y escalan otra vez: no te duermas.
        </li>
        <li>
          Entrenar es mucho más barato por FLOP, pero necesitas muchas GPUs. Sin un centro de datos propio, el precio de cada GPU nueva se dispara.
        </li>
      </ul>
    ),
  },
  {
    title: 'Seguridad, regulación y agentes',
    art: 'safety',
    alt: 'Una investigadora de bata blanca junto a un escudo',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          Nueva estación: <Key>Seguridad</Key>. Invertir en seguridad decide si tu AGI acaba bien o acaba en las noticias.
        </li>
        <li>
          La <Key>regulación</Key> llega quieras o no: evalúa los modelos antes de lanzarlos o paga a un lobby. Con poco cumplimiento llegan multas y comparecencias.
        </li>
        <li>
          Los <Key>agentes</Key> pueden automatizar la investigación, el entrenamiento y las compras. Tú firmas.
        </li>
      </ul>
    ),
  },
  {
    title: 'Cómo acaba esto',
    art: 'endings',
    alt: 'Seis pedestales con interrogaciones y la campana de la bolsa',
    body: (
      <>
        <ul className="m-0 pl-5 flex flex-col gap-1 text-[13px]">
          <li>
            <Key>AGI:</Key> un modelo con capacidad {B.END_AGI_CAP}. Con seguridad, bien; sin ella, <Key>AGI sin frenos</Key>.
          </li>
          <li>
            <Key>Salida a bolsa:</Key> valoración de {money(B.END_IPO_VALUATION)} y {B.END_IPO_PROFIT_QUARTERS} trimestres con beneficios.
          </li>
          <li>
            <Key>Adquisición o cierre:</Key> {B.END_BANKRUPT_SECONDS} s sin caja. Si el modelo vale algo, alguien te compra.
          </li>
          <li>
            <Key>Estalla la burbuja:</Key> prometer muchísimo más de lo que tienes.
          </li>
        </ul>
        <p className="m-0 text-muted">Cada final desbloquea un modificador para la siguiente partida.</p>
      </>
    ),
  },
];

/** Guías por fase. La 0 es el onboarding inicial. */
export const GUIDES: Record<number, { name: string; steps: Step[] }> = {
  0: { name: 'Inicio', steps: START },
  1: { name: 'Fase 1', steps: PHASE1 },
  2: { name: 'Fase 2', steps: PHASE2 },
  3: { name: 'Fase 3', steps: PHASE3 },
};

