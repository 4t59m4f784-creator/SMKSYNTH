# SMKSYNTH no The Firmware Hub

Auditoria em 3 de dezembro de 2026. Candidato inicial ao catálogo SMK-37 Pro, com a release pública 1.3.1. A submissão depende do teste físico descrito abaixo e da aprovação de Marcus Padrini.

| Requisito | Resultado |
| --- | --- |
| Categoria, autoria e metadados | SMK-37, Marcus Padrini. O `fmhub.json` do ramo de revisão inclui descrição em inglês, `devices`, arte, links e origem dos presets. O Hub lê a raiz da branch padrão. |
| Arte | [Captura real da tela PERFORM](card.png), PNG 240 × 240, 3.667 bytes, copiada de [performance.png](../images/performance.png). |
| Código e licenças | GPL-3.0-only. Fontes legíveis no tag `v1.3.1` (`56f24e1`), com avisos em [CREDITS.md](../../CREDITS.md) e [LICENSING.md](../../LICENSING.md). |
| Sons e presets | OberVave factory programs e JIANT DRUM-X são presets paramétricos sob GPL-3.0-only. Os kits 606/707 são variações sintetizadas. Os cinco patterns e oito favoritos do banco de fábrica são conteúdo de performance curado por Marcus. O `sounds` declara o banco e suas origens, sem afirmar que todo o conteúdo é autoral. Sem indicação de gravações de terceiros ou ROM de samples. |
| Distribuição | [Release v1.3.1](https://github.com/4t59m4f784-creator/SMKSYNTH/releases/tag/v1.3.1). Quatro `.fwsc` oficiais com CRC do pacote e SHA-256 conferidos contra os downloads publicados. O instalador oficial seleciona o modelo e o pacote. Para Pro, `first-install` parte do V016 e inicializa o banco de fábrica. `update` preserva o banco em origens compatíveis. |
| Identidade | Identidades lidas dos pacotes, `SMK-37 Pro_19668` e `SMK-37 Elite_19668`, duas variantes por modelo. O README ainda cita `_19664` em uma instrução antiga. A fonte dos descritores USB usa VID/PID `1209:0001` no app e `1209:0002` no loader. São campos distintos do nome de produto lido por SysEx. A ferramenta pública de colisões aceita apenas nomes `FM-1_`, então a unicidade dos nomes SMK fica para confirmação do Hub. |
| Loader | `ota.bin` presente e com CRC válido em todos os pacotes. First install tem loader de 7.223 bytes nos dois modelos. Os updaters têm 7.760 bytes no Pro e 7.764 no Elite. A inspeção de arquivo não confirma uma transição física. |
| Flash e modelos | O app e o loader compartilham `FL_JEDEC_OK`. A configuração SMK aceita `0xEB6014` e `0x856014` e recusa `0xB36014`. Isso descreve a lógica dos builds, sem validar unidades de todas as revisões. Elite tem pacotes dedicados e validação anterior do fluxo de instalação, mas falta evidência do ciclo da 1.3.1 final. MKE-P37 fica fora. |
| Teste físico | O runtime PS3 `_19667` foi aprovado no Pro e promovido para `_19668`. A [matriz publicada](../VALIDATION.md) registra que os quatro pacotes finais não foram instalados individualmente. Falta registro do Pro com os arquivos públicos da versão, partindo do V016, atualizando de outra versão compatível e voltando ao V016. As ocorrências relatadas de crash, glitches e distorção na 1.3.1 permanecem em aberto. |
| VIBE FM | Nenhum alvo nativo VIBE, integração de SDK ou pacote de release VIBE identificado no tag. O WASM é do simulador web próprio. A referência a VIBE FM Mk1 no comentário do OberVave é histórico de upstream. Os campos VIBE ficam ocultos na categoria SMK-37. |
| Verificação por e-mail | Pendente. Inserir somente o código específico desta submissão após recebê-lo. |

## Regras do Hub e links públicos

O fluxo de instalação com um clique, a identidade `FM-1_<número>` e os testes a partir do V15 e de outro firmware são descritos para o FM-1. O Hub alerta ali sobre a revisão `0xB36014`. Para SMK-37, o formulário pede o modelo real testado, a origem e a saída do firmware. O catálogo usa `devices` e encaminha para o instalador do criador. As instruções de formato, atribuição de áudios, fonte pública e confirmação de autoria também se aplicam ao cadastro. A assinatura GitHub é opcional.

- [Formulário](https://thefirmwarehub.com/submit/), [especificação do manifesto](https://thefirmwarehub.com/fmhub.md), [validador](https://thefirmwarehub.com/kb/#fmhub) e [catálogo SMK-37](https://thefirmwarehub.com/smk37/).
- [Site](https://4t59m4f784-creator.github.io/SMKSYNTH/), [instalador Pro/Elite](https://4t59m4f784-creator.github.io/SMKSYNTH/install/), [simulador](https://4t59m4f784-creator.github.io/SMKSYNTH/simulator/) e [backup e restauração](https://4t59m4f784-creator.github.io/SMKSYNTH/backup/). Backup não é editor de patches.
- [Manual EN](https://github.com/4t59m4f784-creator/SMKSYNTH/releases/download/v1.3.1/SMKSYNTH-1.3.0-Manual-EN.pdf), [Quick Start EN](https://github.com/4t59m4f784-creator/SMKSYNTH/releases/download/v1.3.1/SMKSYNTH-1.3.0-Quick-Start-EN.pdf) e [demonstração oficial](https://www.youtube.com/watch?v=Ax-RqjtUFjc). Os PDFs da 1.3.0 são os manuais disponibilizados na release 1.3.1.

### Incidente de publicação

O ZIP público atual tem SHA-256 iniciado por `3eecfb61`, contra `c18a6cb1` na lista congelada do tag. As duas listas concordam nos quatro binários e no manifesto. A comparação do ZIP público com o tag encontrou 1.027 arquivos correspondentes por caminho. Seis têm conteúdo diferente (três workflows, `tools/package_release.py` e dois arquivos do instalador web). Quatro arquivos de `web/mpc/` são exclusivos do ZIP. O código de firmware comparado coincide com o tag. O repositório no tag é a referência para a versão. O [run 46305685032](https://github.com/4t59m4f784-creator/SMKSYNTH/actions/runs/46305685032) é o registro do incidente.

`publish.yml` pode sobrescrever ZIP, checksums, manifesto e PDFs da 1.3.1 via `--clobber`. A proposta exclui `fmhub.json` e `docs/fmhub/**` dos gatilhos por push de `publish.yml` e `release-review.yml`. A revisão também ignora PRs cujo diff inteiro se limite a esses caminhos e aos dois workflows ajustados. `tuning-test.yml` publica o site quando `web/site/**` ou seu YAML muda e não coincide com este diff. `pages.yml` é manual. Os demais workflows têm branches experimentais ou filtros específicos de código. Os filtros funcionam quando **todos** os caminhos de um push estão excluídos. Mantenha o merge e o futuro commit de verificação isolados desses outros caminhos. Um push misto ou dispatch manual ainda pode acionar a publicação.

## Formulário em inglês

| Field | Value |
| --- | --- |
| For which device? | SMK-37 |
| Repository | https://github.com/4t59m4f784-creator/SMKSYNTH |
| Name of the firmware | SMKSYNTH |
| Your name, as it should appear | Marcus Padrini |
| Your address | Use the email address Marcus chooses for confirmation. |
| Real-device test | Check after completing and recording the final release round trip on the Pro. |
| Rights | Mark only after Marcus confirms the GPL-licensed preset and factory-bank declaration in `sounds`. |
| Which device?, What it is, Which VIBE features, VIBE Box Challenge | Hidden for SMK-37. |

**How you tested it.** Texto para preencher após obter o log. Mantenha somente as etapas realizadas e identifique a revisão se conhecida.

> On an M-VAVE SMK-37 Pro [hardware revision / JEDEC ID if known], I used the official web installer to install the published SMKSYNTH 1.3.1 Pro first-install package from stock V016. I also used the published Pro update package from [tested version] and verified that my bank was preserved. I confirmed the SMK-37 Pro_19668 identity and tested pattern changes, splits/layers and audio. I returned to stock Pro V016 using [actual tool and path].

**Anything Sven should know**

> Thank you, Sven, for OberVave, Dinghy, and for running The Firmware Hub. OberVave is the heart of SMKSYNTH's ANALOG engine. DRUM-X comes from Juan Ignacio Antonucci's JIANT, and the supersaw detune work draws on 3dSam's Clipper. Our SMK-37 work builds on Leo Kuroshita's Felucca, isod89's SLOOP, and M. Geisler's porting work. My focus was live performance: splits, layers, patterns and Endless MIDI. Please link the SMK-37 Pro card to our installer. The release has separate first-install and preserving-update files for Pro and Elite. For this card, use the Pro path. The v1.3.1 tag is the source reference. We are tracking reports of crashes and audio glitches with 1.3.1.

## Concluir

1. Registre no Pro o ciclo da release final e quais sons e testes de estabilidade foram exercitados. Se a 1.3.1 não passar, mantenha a submissão pendente e consulte Sven sobre a seleção de versão. O padrão do Hub é a release mais recente com `.fwsc`. Para adicionar Elite, documente separadamente a instalação, atualização e saída da versão exata nesse modelo.
2. Após aprovação, revise novamente os gatilhos da ponta da `main` e o diff efetivo. Integre os metadados sem combinar com arquivos do site, firmware ou releases. Rode o [validador do manifesto](https://thefirmwarehub.com/kb/#fmhub) usando a URL do repositório público.
3. Com autorização para enviar, selecione SMK-37, complete o formulário e abra o link de confirmação no e-mail. Use o código da mensagem ou da página de status no campo raiz `verify` de `fmhub.json`, em um commit isolado. O Hub lê a branch padrão. Preserve o link privado da página de status.
4. Use **Check again** na página de status e acompanhe a resposta por e-mail. Confira versão, modelo, arte, simulador e destino do botão Install no catálogo de teste. O Hub aceita novo envio para o mesmo repositório como atualização. Depois de listado, o código pode ser removido.
