# Pruebas de SMKSYNTH Companion 1.5.1

La transición de DEVICE a USB Host se probó en un SMK-37 Pro con la candidata HF1. Se verificaron los 70 sectores del banco y las lecturas de Companion antes y después de actualizar coincidieron en los 286 720 bytes. La aplicación pública cambia la versión y la identificación USB de 19696 a 19697.

La prueba automática recorre 50 ciclos de cambio de modo, ambas flechas, cancelación por tiempo, reanudación del tráfico USB y bloqueo durante transferencias. La primera instalación y los paquetes Elite se comprobaron por simulación. El instalador verifica el modelo y la integridad del paquete.

## Límites conocidos

- USB Host sigue en beta. El SMK puede confundir un ordenador en reposo con un cable desconectado. Retira el cable antes de confirmar con la flecha derecha.
- Los arreglos densos con SUPER y DRUM-X pueden causar cortes de audio, en especial Synth Orchestra en STABLE. Prueba PERFORMANCE y reinicia el teclado después de cambiar de perfil.
- La grabación de vídeo en iPhone con audio USB puede introducir chasquidos.

[Archivos y sumas SHA-256](https://github.com/4t59m4f784-creator/SMKSYNTH/releases/tag/v1.5.1) · [Historial de pruebas en inglés](VALIDATION.en.md) · [Documentación en español](README.es.md)
