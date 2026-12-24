---
document: parental-consent
version: 2026-12-24
language: es
status: BORRADOR. No lo ha aprobado ningún abogado. No publicar.
---

# Consentimiento para tu hijo o hija

Versión 2026-12-24 · válida desde {{EFFECTIVE_DATE}} · [English](../en/parental-consent.md) · [Aviso de privacidad](privacy-notice.md)

Son tres textos que van juntos: un primer correo, una pantalla y un segundo correo. La aplicación y el servidor rellenan `{nickname}`, `{date}`, `{hours}` y `{link}`.

## Texto 1 · Correo cuando alguien crea una cuenta familiar

**Asunto:** Tu sí o tu no para que juegue tu hijo o hija

¡Hola!

Alguien, esperamos que tú, ha creado una cuenta familiar de Mirabrilla con esta dirección de correo. Antes de añadir a un menor necesitamos tu permiso. Sin él no
guardamos nada sobre tu hijo o hija, y puede seguir jugando en el teléfono.

- **Qué nos gustaría guardar:** un nombre inventado, una figura, el grupo de edad, el idioma, la partida, los metros caminados y los minutos de juego. Regalos e
  intercambios dentro de tu familia. Amistades de fuera solo si dices que sí a cada una.
- **Para qué:** para que el juego funcione y sea seguro. Para nada más.
- **Quién lo recibe:** nadie, salvo las empresas que hacen funcionar nuestro servidor y envían nuestros correos por encargo nuestro.
- **Nunca:** el nombre real, el cumpleaños, fotos, contactos ni dónde está el menor.

El aviso completo: {{WEBSITE}}/es/privacy

**Botón: Es mi dirección. Quiero añadir a un menor** → {link}

El botón funciona durante {hours} horas. Si no haces nada, borramos esta dirección de correo a los 14 días y no volvemos a escribirte.

{{OPERATOR_NAME}}, {{OPERATOR_ADDRESS}}, {{OPERATOR_PHONE}}, {{PRIVACY_EMAIL}}

## Texto 2 · Pantalla «Añadir a un menor»

**¿Guardamos bien la partida de {nickname}?**

También puede jugar sin este paso. Entonces la partida vive solo en este teléfono.

| Guardamos | Nunca guardamos |
|---|---|
| un nombre inventado, una figura, el grupo de edad, el idioma | el nombre real, el cumpleaños |
| la partida y tus reglas | fotos, sonidos, contactos |
| los metros caminados y los minutos de juego | dónde está |
| regalos e intercambios dentro de tu familia | mensajes: no hay chat |

**Quién lo recibe:** nadie, salvo las empresas que hacen funcionar nuestro servidor y envían nuestros correos. Solo pueden hacer lo que les encargamos.

**Puedes cambiar de idea cualquier día:** Familia → Personas adultas → Cuenta → {nickname} → Borrar. Podrá seguir jugando en este teléfono.

[Leer el aviso de privacidad completo]({{WEBSITE}}/es/privacy)

- [ ] Soy una persona adulta, y soy madre, padre o tutor legal de este menor.
- [ ] Acepto que {{OPERATOR_NAME}} guarde y use estos datos para que pueda jugar.

Botones: **Acepto** · **Ahora no, jugar sin esto**

*Para la pantalla: las dos casillas empiezan vacías. Los dos botones tienen el mismo tamaño. Las amistades, los intercambios con amistades y las compras siguen
apagados; cada cosa tiene su propia pregunta más adelante.*

## Texto 3 · Correo un día después de añadir a un menor

**Asunto:** Dijiste que sí para {nickname}

¡Hola!

El {date} nos permitiste guardar la partida de {nickname}. Con este correo comprobamos que de verdad fuiste tú.

- **¿Fuiste tú?** Entonces no tienes que hacer nada.
- **¿No fuiste tú, o has cambiado de idea?** Puedes retirar tu sí ahora o cualquier otro día. Abre el botón y elige «Borrar», o simplemente contesta a este correo.
  Entonces borramos el perfil de {nickname}. Podrá seguir jugando en el teléfono, sin cuenta.

**Botón: Verlo o retirar mi sí** → {link}

El texto que aceptaste: {{WEBSITE}}/es/consent/2026-12-24

{{OPERATOR_NAME}}, {{OPERATOR_ADDRESS}}, {{OPERATOR_PHONE}}, {{PRIVACY_EMAIL}}
