# SMKSYNTH Companion 1.5.1

A troca entre DEVICE e USB Host foi validada no SMK-37 Pro com a candidata HF1. Os 70 setores do banco foram conferidos após a atualização, e as leituras do Companion antes e depois coincidiram integralmente. A versão de distribuição usa a identificação 19697. A candidata testada usava 19696.

O teste automatizado cobre 50 ciclos de troca, as duas setas, cancelamento por tempo, retomada do tráfego USB e proteção durante transferências. A primeira instalação e os pacotes Elite foram verificados em software. O Host permanece em beta. O teclado não distingue com segurança um computador em suspensão de um cabo desconectado. Só confirme com o cabo retirado.

---

# SMKSYNTH Companion 1.5.0

O teste de bancada físico desta edição cobre a atualização no SMK-37 Pro. A instalação inicial e o Elite foram verificados em software. O USB Host continua em beta, com testes em simulador. Arranjos densos com Supersaw e DRUM-X ainda podem causar interrupções, em particular Synth Orchestra em STABLE. Para esses arranjos, use PERFORMANCE e reinicie o instrumento depois de mudar o perfil. Podem ocorrer cliques na gravação de vídeo por USB no iPhone.

## Ensaios da versão 1.5.0

- Após a atualização por USB, o Pro respondeu com a identificação 19696. A leitura completa confirmou os 286.720 bytes salvos e os 70 setores após os testes.
- Foram testados 77 timbres e 16 cenas temporárias, com 35.128 eventos de nota nos quatro canais. A captura estéreo por USB a 48 kHz durou cerca de 19 minutos, sem erro do capturador ou reinício inesperado. Em três cópias temporárias, HOLD ficou desligado para permitir o encerramento em INT.
- O Chrome confirmou 231 de 231 envios temporários. Houve uma confirmação ausente em um ensaio separado com uma ponte de teste. As quatro novas rodadas pela ponte confirmaram os 308 envios com dois receptores. A causa da ocorrência isolada não foi determinada. Se faltar confirmação, confira a parte no teclado antes de enviar de novo.
- Em simulação, 64 comparações com a LAB3 e outras 20 séries de trocas de patterns com MIDI simultâneo produziram áudio digital idêntico. A diferença mediana do tempo de processamento ficou abaixo de 1,6% por grupo. Os dados comparam as engines no computador. Não medem a ocupação de CPU ou os prazos internos do chip.
- O teste de redesenho de SEQ → TRANSPOSE cobre ANALOG e DRUM-X nas quatro partes em simulador. A inspeção do visor físico continua pendente.

---

# Validação pública 1.3.1

Runtime aprovado: PS3 /19667. As fontes do firmware são idênticas à PS3 aprovada; a promoção muda versão/identidade para 19668 em Pro e Elite. RAM estática 96.384/98.304 bytes; pool 332.180/344.064; mesma polifonia. Nenhuma alteração de síntese adicional entrou na promoção.

O usuário confirmou o primeiro bumbo na transição para o pattern 1 e grande estabilidade em trocas repetidas com BPMs diferentes. Regressões nativas PS1/PS2/PS3, sanitizers, primeiro ataque no mesmo CTL de recall, 10.128 pedidos rápidos e 253 commits, PCM de recalls sem mudança de engine idêntico à PS2, áudio/fallback dual-core, controles, MIDI e WASM foram verificados no desenvolvimento.

Os quatro pacotes públicos finais são checados por SHA-256, CRC, identidade e loader do modelo. Aplicações de instalação inicial/update são iguais; somente a primeira instalação recebe o banco de fábrica, inalterado. A atualização preserva banco, tema e mapas MIDI. A ferramenta de backup reconhece 19664–19668, além das versões anteriores compatíveis.

Testes de host não substituem medição de CPU ou a instalação de cada pacote em cada modelo. O runtime PS3 foi aprovado em hardware; os quatro pacotes finais 1.3.1 não foram instalados individualmente. Mantido o problema conhecido de cliques em gravação de vídeo USB no iPhone. O manual e os PDFs da 1.3.0 continuam válidos, pois não houve mudança de funcionalidades.

[Notas](RELEASE-1.3.1.md) · [Manifesto](../RELEASE.json)
