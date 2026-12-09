import type { LegalContent } from "./types";

const content: LegalContent = {
  draftNotice:
    "Borrador pendiente de revisión por un abogado cualificado. Este texto describe cómo funciona realmente Balagh, pero aún no es jurídicamente definitivo.",
  contentsLabel: "Índice",
  privacy: {
    title: "Política de privacidad",
    intro:
      "Balagh recoge solo lo necesario para tramitar tus avisos. Nada que te identifique se muestra en público. Esta página explica, con palabras sencillas, qué datos se tratan, por qué, durante cuánto tiempo y cuáles son tus derechos.",
    sections: [
      {
        id: "controller",
        title: "Quién es responsable",
        paragraphs: [
          "El responsable del tratamiento es la administración que gestiona Balagh: [nombre y dirección de la administración — por completar]. Para cualquier pregunta sobre tus datos, escribe a [dirección de contacto de protección de datos — por completar].",
          "El tratamiento se rige por la Ley marroquí 09-08 sobre la protección de las personas físicas respecto al tratamiento de datos personales, bajo la supervisión de la CNDP. Número de declaración o autorización de la CNDP: [por completar].",
        ],
      },
      {
        id: "collect",
        title: "Qué recogemos",
        paragraphs: ["Solo tratamos:"],
        items: [
          "tu correo electrónico y, si quieres, el nombre que indiques al registrarte;",
          "tu idioma preferido y si quieres recibir correos de seguimiento;",
          "el contenido de tus avisos: categoría, descripción, dirección opcional, ubicación y fotos;",
          "registros técnicos y de seguridad (dirección IP, navegador, fecha) para proteger el servicio.",
        ],
      },
      {
        id: "purposes",
        title: "Para qué los usamos",
        paragraphs: [
          "Tus datos sirven para enviar el problema al servicio municipal competente, informarte de su avance, evitar duplicados y abusos, y mantener la seguridad del servicio. Nunca se venden ni se usan para publicidad.",
          "Base jurídica propuesta: el cumplimiento de una misión de interés público para tramitar los avisos, tu consentimiento para los elementos opcionales (nombre, fotos, posición GPS) y el interés legítimo para la seguridad. Un abogado debe confirmar estas bases.",
        ],
      },
      {
        id: "public",
        title: "Qué es público",
        paragraphs: [
          "El mapa público muestra la referencia del aviso, su categoría, su estado, el distrito, la fecha, las fotos y una ubicación aproximada a propósito (desplazada entre 15 y 35 metros).",
          "Tu nombre, tu correo, la descripción y la dirección que escribiste nunca son públicos. Los avisos rechazados u ocultados por el personal no aparecen en el mapa.",
        ],
      },
      {
        id: "photos-location",
        title: "Fotos y ubicación",
        paragraphs: [
          "Las fotos se hacen con la cámara de tu teléfono. Antes del envío se reducen y se eliminan sus metadatos (EXIF, incluida la posición GPS y el modelo del dispositivo). Evita fotografiar caras o matrículas.",
          "Tu posición solo se pide cuando pulsas «Usar mi posición». Solo sirve para colocar el marcador de ese aviso; puedes moverlo o colocarlo a mano. La ubicación exacta solo la ve el personal que tramita el aviso.",
        ],
      },
      {
        id: "staff-access",
        title: "Quién ve tus datos",
        paragraphs: [
          "Los agentes solo ven los avisos de su servicio y, en ellos, el nombre de la cuenta de quien avisó. Los administradores pueden ver todos los avisos y la lista de cuentas (incluido el correo) para gestionar los accesos.",
          "El acceso del personal está protegido por verificación en dos pasos y cada acción sensible queda registrada en un registro de auditoría.",
        ],
      },
      {
        id: "publication",
        title: "Normas de publicación para el personal",
        paragraphs: [
          "El personal puede publicar el estado de un aviso y notas dirigidas a quien avisó. Las notas marcadas como «internas» solo las ve el personal.",
          "Un aviso se oculta del mapa público cuando la foto o el texto muestran a una persona identificable, una matrícula, el interior de una vivienda, datos personales, contenido ofensivo o un lugar sensible para la seguridad, o cuando quien avisó lo pide.",
          "La decisión corresponde al agente del servicio responsable o a un administrador. Si no están de acuerdo, decide un administrador. Un aviso rechazado nunca se publica.",
        ],
      },
      {
        id: "emails",
        title: "Correos electrónicos",
        paragraphs: [
          "Enviamos los correos que necesita tu cuenta (confirmación, enlace de acceso, restablecimiento de contraseña) y, si lo aceptas, un correo cada vez que cambia el estado de uno de tus avisos. Estos correos nunca contienen la ubicación exacta ni las notas internas.",
          "Puedes desactivar los correos de seguimiento en Ajustes o con el enlace para darte de baja que incluye cada correo.",
        ],
      },
      {
        id: "storage",
        title: "Almacenamiento en tu navegador",
        paragraphs: ["Balagh no usa cookies publicitarias ni herramientas de medición de audiencia. Solo guarda en tu navegador:"],
        items: [
          "balagh.theme: tu elección de apariencia (Aïn Diab claro u oscuro);",
          "balagh.lang: el idioma elegido;",
          "balagh.help.report: que cerraste la tarjeta de ayuda del formulario;",
          "balagh.intro (solo durante la sesión): que ya viste la animación de bienvenida;",
          "sb-…-auth-token: tu sesión de Supabase, que se borra al cerrar sesión.",
          "Si la verificación antirrobots Cloudflare Turnstile está activada, Cloudflare puede guardar datos técnicos necesarios para esa verificación.",
        ],
      },
      {
        id: "processors",
        title: "Proveedores y transferencias",
        paragraphs: [
          "Balagh se apoya en proveedores técnicos: Supabase (base de datos, acceso, almacenamiento de fotos), el alojamiento del sitio, un servicio de envío de correos y, si está activado, una herramienta de seguimiento de errores configurada para no recibir datos personales.",
          "Algunos de estos proveedores están fuera de Marruecos. Estas transferencias están sujetas a la autorización de la CNDP y a compromisos contractuales de confidencialidad.",
        ],
      },
      {
        id: "security",
        title: "Seguridad y conservación",
        paragraphs: [
          "Las conexiones están cifradas (HTTPS), las fotos se guardan en un espacio privado y cada cuenta solo accede a lo que le corresponde. Los plazos de conservación figuran en la tabla de abajo.",
        ],
      },
      {
        id: "rights",
        title: "Tus derechos",
        paragraphs: [
          "Según la Ley 09-08 tienes derecho de acceso, rectificación y oposición. En Ajustes puedes descargar tus datos (archivo JSON) y eliminar tu cuenta.",
          "Si eliminas tu cuenta, tus avisos públicos siguen visibles por interés general, pero el vínculo contigo se elimina para siempre. También puedes dirigirte a la CNDP (www.cndp.ma).",
        ],
      },
      {
        id: "changes",
        title: "Cambios",
        paragraphs: [
          "Actualizaremos esta página si el servicio cambia. La fecha de la última actualización aparece arriba. Cualquier cambio importante se anunciará en la aplicación.",
        ],
      },
    ],
  },
  terms: {
    title: "Condiciones de uso",
    intro: "Al usar Balagh aceptas estas normas sencillas, que mantienen el servicio útil para todos.",
    sections: [
      {
        id: "purpose",
        title: "Para qué sirve el servicio",
        paragraphs: [
          "Balagh permite a los vecinos avisar de problemas en los espacios públicos de Casablanca y seguir su tramitación. No es un servicio de emergencias: si alguien está en peligro, llama al 19 (policía), al 15 (protección civil) o al 177 (Gendarmería Real).",
        ],
      },
      {
        id: "account",
        title: "Tu cuenta",
        paragraphs: [
          "Usa un correo válido y mantén tu contraseña en secreto. Eres responsable de los avisos enviados desde tu cuenta. Una cuenta por persona.",
        ],
      },
      {
        id: "content",
        title: "Avisos aceptados",
        paragraphs: ["Describe problemas reales con exactitud. No envíes:"],
        items: [
          "datos personales (nombres, teléfonos, matrículas) en la descripción;",
          "fotos de personas identificables o del interior de una vivienda;",
          "insultos, amenazas, contenido discriminatorio o publicitario;",
          "avisos falsos o el mismo problema repetido varias veces.",
        ],
      },
      {
        id: "privacy",
        title: "Privacidad",
        paragraphs: ["Tu nombre nunca es público. La política de privacidad, que forma parte de estas condiciones, describe cómo se tratan tus datos."],
      },
      {
        id: "moderation",
        title: "Moderación",
        paragraphs: [
          "El personal municipal puede rechazar un aviso indicando el motivo, ocultarlo del mapa público o suspender una cuenta que no respete estas normas. El rechazo es definitivo.",
        ],
      },
      {
        id: "licence",
        title: "Uso de tu contenido",
        paragraphs: [
          "Al enviar un aviso autorizas a la administración a usar y publicar su categoría, estado, fotos y ubicación aproximada como parte del servicio público. Confirmas que tienes derecho a compartir esas fotos.",
        ],
      },
      {
        id: "availability",
        title: "Disponibilidad",
        paragraphs: [
          "El servicio se ofrece tal cual. Los plazos de tramitación dependen de los servicios responsables y no están garantizados. Podemos interrumpir el servicio por mantenimiento.",
        ],
      },
      {
        id: "closing",
        title: "Cierre de la cuenta",
        paragraphs: ["Puedes eliminar tu cuenta en cualquier momento en Ajustes. Tus avisos públicos siguen visibles sin ningún vínculo contigo."],
      },
      {
        id: "law",
        title: "Ley aplicable",
        paragraphs: ["Estas condiciones se rigen por el derecho marroquí. Tribunal competente: [por confirmar por un abogado]."],
      },
    ],
  },
  retention: {
    title: "Plazos de conservación",
    intro: "Plazos propuestos, pendientes de aprobación por la administración y un abogado.",
    columns: { data: "Datos", period: "Se conservan", note: "Qué pasa después" },
    rows: [
      { id: "account", data: "Cuenta (correo, nombre, idioma)", period: "Hasta que se elimine la cuenta", note: "Se borra para siempre; los avisos públicos quedan sin vínculo contigo." },
      { id: "reports", data: "Avisos", period: "Se conservan como archivo del servicio público", note: "El vínculo con quien avisó se elimina si se borra la cuenta." },
      { id: "photos", data: "Fotos", period: "Igual que el aviso", note: "Las fotos no vinculadas a un aviso se borran automáticamente." },
      { id: "history", data: "Historial y notas", period: "Igual que el aviso", note: "El nombre del empleado se elimina si se borra su cuenta." },
      { id: "emails", data: "Registros de correos de seguimiento", period: "90 días", note: "Se borran; solo sirven para evitar envíos repetidos." },
      { id: "contact", data: "Mensajes del formulario de contacto", period: "12 meses en el buzón", note: "Balagh no los guarda; solo una huella anónima limita los envíos (24 horas)." },
      { id: "security", data: "Registros de seguridad", period: "400 días (mínimo 90)", note: "Se borran automáticamente." },
      { id: "browser", data: "Almacenamiento del navegador", period: "Hasta que lo borres", note: "La sesión se borra al cerrar sesión." },
    ],
  },
};

export default content;
