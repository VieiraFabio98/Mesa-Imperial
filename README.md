# Mesa Imperial

Aplicativo para acompanhar partidas presenciais de **Twilight Imperium** (jogo base, em português). Ele mostra na mesa de quem é a vez, o que a pessoa está decidindo e como está a partida. O tabuleiro, as cartas e as miniaturas continuam sendo os de verdade.

O tablet fica no centro da mesa e guarda a partida. Cada jogador entra com o próprio celular pelo Wi-Fi, no navegador, sem instalar nada.

> **Projeto de fã, feito apenas para uso pessoal.** Não é um produto oficial, não tem fins comerciais e não tem vínculo com a Fantasy Flight Games. Veja [Uso pessoal](#uso-pessoal).

![Turno de um jogador na fase de ação](imagens/acao.jpg)

## O que ele faz
- Conduz a rodada pelas fases de estratégia, ação, status e agenda, com a ordem de iniciativa
- Marca pontos, objetivos, leis e o histórico, com o tempo da partida e o de cada jogador
- Traz as 17 facções do jogo base
- Mostra um resumo no fim, com gráfico de pontos e imagem para compartilhar, e guarda o histórico de partidas
- Registra combates e quem venceu, com trilha sonora própria e placar de guerra. Etapas e dados no aplicativo são opcionais
- Mostra no celular de cada um a sua facção, as fichas, os bens e as decisões que são dele
- Salva a partida sozinho: dá para fechar o aplicativo ou bloquear o tablet e continuar depois

## Telas

### No tablet

| Preparação | Escolha das estratégias |
|---|---|
| ![Escolha das facções e dos jogadores](imagens/preparacao.jpg) | ![Jogador escolhendo a carta de estratégia](imagens/estrategia.jpg) |
| **Combate** | **Placar de guerra** |
| ![Confronto entre duas facções em tela cheia](imagens/combate.jpg) | ![Vitórias, derrotas e empates de cada facção](imagens/guerra.jpg) |

### No celular

| Partida | Combate | Minha facção |
|---|---|---|
| ![Celular mostrando de quem é a vez](imagens/celular-jogador.jpg) | ![Celular durante um combate](imagens/celular-combate.jpg) | ![Celular com os dados da facção do jogador](imagens/celular-faccao.jpg) |

## Pastas
- `tracker/`: a tela do tablet (`index.html`) e a do celular (`jogador.html`)
- `plugins/mesa-servidor/`: servidor da rede, gravação da partida e tela sempre ligada, em Java (Android) e Swift (iOS)
- `tracker/som/`: trilha original do combate. Foi gerada por `ferramentas/gerar-trilha.js` com instrumentos gravados do banco FluidR3 (licença MIT)
- `tracker/icones.js`: ícones [Lucide](https://lucide.dev) (licença ISC) usados nas telas, reunidos por `ferramentas/gerar-icones.js`
- `android/` e `ios/`: projetos gerados pelo Capacitor
- `ferramentas/servidor-teste.js`: imita o tablet no computador, para desenvolver

Depois de mudar algo em `tracker/` ou no plugin, rode `npm run sincronizar`.

## Gerar para Android
Precisa de Node 24, JDK 21 e Android SDK (plataforma 37).

    npm install
    npm run android

O instalador sai em `android/app/build/outputs/apk/debug/app-debug.apk`. Funciona do Android 8 em diante.

Nesta máquina o Java está em `~/.local/share/jdk-21` e o SDK em `~/Android/Sdk`. Antes de gerar, em bash ou zsh:

    export JAVA_HOME=~/.local/share/jdk-21 ANDROID_HOME=~/Android/Sdk

## Gerar para iPad sem ter um Mac
O `codemagic.yaml` compila o aplicativo em um Mac na nuvem e entrega um `.ipa` sem assinatura. A assinatura é feita depois, neste computador, com uma conta Apple gratuita.

1. Crie um repositório **privado** no GitHub e envie esta pasta.
2. No Codemagic, entre com a conta do GitHub, adicione o repositório e escolha a configuração `codemagic.yaml`.
3. Toque em Start new build e escolha "iPad sem assinatura". Nada roda sozinho a cada envio.
4. Baixe `mesa-imperial-sem-assinatura.ipa` em Artifacts.
5. Conecte o iPad pelo cabo e instale com o Impactor ou o iloader. No iPad, ative o Modo de Desenvolvedor em Ajustes, Privacidade e Segurança, e confie na conta em Ajustes, Geral, VPN e Gerenciamento de Dispositivo.

Com conta gratuita, o aplicativo vence em 7 dias. Instale de novo por cima, sem apagar, para manter a partida.

## Gerar para iPad com um Mac

    npm install
    npm run ios

No Xcode, escolha sua equipe em Signing & Capabilities, conecte o iPad e toque em Run.

## Testar no computador

    npm run teste

Abra o endereço mostrado (faz o papel do tablet) e, em outra janela, o endereço que aparece em Menu, Conectar celulares.

## Uso pessoal
Este projeto foi feito por um fã, só para jogar com os amigos. Não é vendido e não deve ser publicado em lojas de aplicativos.

Twilight Imperium, seus nomes, símbolos e ilustrações pertencem à Fantasy Flight Games e aos respectivos donos. O aplicativo não substitui o jogo: é preciso ter o original para jogar.
