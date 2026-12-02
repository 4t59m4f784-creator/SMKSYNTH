# SMKSYNTH 1.3.1-ac1

Candidato de teste para SMK-37 Pro e Elite com SMKSYNTH 1.2.2, 1.3.0 ou 1.3.1 já instalado. Identidade experimental 19669. A versão pública 1.2.2 é a referência de retorno e comparação.

## Instalação

Exporte um backup antes de começar. Para usar o instalador do pacote, extraia o ZIP, abra um Terminal na pasta extraída e execute `python3 -m http.server 8765 --bind 127.0.0.1`. Abra [o instalador local](http://127.0.0.1:8765/) no Chrome ou Edge do computador. A página identifica Pro/Elite, confere os quatro pacotes e oferece a instalação do AC1 e o retorno oficial à 1.2.2. A opção de backup da mesma página reconhece as duas identidades. Mantenha a alimentação e o USB conectados durante a gravação.

## Comparação no teclado

1. Em GLOBE, avance até THEME / AUDIO CORES. Confira ACTIVE: SINGLE CORE. A primeira inicialização usa esse modo.
2. Repita o mesmo pattern, com os mesmos timbres e BPM. Comece com volume baixo e teste Analog com Supersaw no OSC1, release longo e DRUM-X tocando junto. Inclua as trocas de patterns que provocavam problemas.
3. Pare a sequência, solte teclas e sustain, gire K2 para MULTICORE e aguarde POWER CYCLE TO APPLY. Desligue e ligue. Confirme ACTIVE: MULTICORE e repita a reprodução. CPU1 UNAVAILABLE indica que o teclado está executando em single core apesar da preferência salva.
4. Se o defeito aparecer, anote o modelo, modo ativo, pattern, tempo até o sintoma e se houve estalo, perda de áudio ou tela vermelha. Se possível, faça uma foto da tela. O diagnóstico GLOBE + SCALE permite armar uma captura com K2, sair com PATCH e iniciar a sequência com PLAY. K3 muda a página de resultados.
5. Para voltar à 1.2.2, escolha SINGLE CORE e aguarde o término do salvamento antes de atualizar. Isso grava tema e fonte de BPM no formato reconhecido pelas versões anteriores. A 1.2.2 usa os recursos disponíveis naquela versão. Faça o backup antes de salvar patterns ou timbres em outra versão.

Os dois modos usam os mesmos dados, efeitos por parte e parâmetros. Em single core, o firmware mantém o segundo núcleo fisicamente parado desde o boot. Em multicore, ele renderiza parte das vozes Analog. DRUM-X, mixer e efeitos continuam no primeiro núcleo. O volume físico, os sends e o limitador de saída ficam operacionais. O mixer deixa de exibir a página MASTER e o DSP ignora seus valores legados, guardados no formato original dos presets e patterns.

A comparação entre os dois modos no AC1 testa o efeito do segundo núcleo com o MASTER fora do caminho em ambos. O retorno estável à 1.2.2 mostra uma regressão entre versões. A comparação sozinha não identifica qual mudança causou o problema.

## Build

JieLi 20260730.1 e SDK AC79NN_SDK_V1.2.1_2023-12-13. Com JIELI_TOOLCHAIN e AC79_SDK configurados, use:

```sh
OBV_DEFS=-DOBV_DUAL_CORE=1 ./build.sh --board smk37 --model pro --voice-hardware --release 1.3.1-ac1 --experimental-id 19669
OBV_DEFS=-DOBV_DUAL_CORE=1 ./build.sh --board smk37 --model elite --voice-hardware --release 1.3.1-ac1 --experimental-id 19669
```

Pacotes de atualização sem banco de fábrica. Versão experimental, com validação física pendente. Código sob GPL-3.0-only no repositório SMKSYNTH.
