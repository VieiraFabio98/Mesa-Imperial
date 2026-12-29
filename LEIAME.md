# Mesa Imperial

Painel de mesa para Twilight Imperium (jogo base). O tablet é a tela principal e guarda a partida; os celulares entram pelo Wi-Fi, no navegador, sem instalar nada.

## Pastas
- `tracker/`: a tela do tablet (`index.html`) e a do celular (`jogador.html`)
- `plugins/mesa-servidor/`: servidor da rede, gravação da partida e tela sempre ligada, em Java (Android) e Swift (iOS)
- `tracker/som/`: trilha original do combate. Foi gerada por `ferramentas/gerar-trilha.js` com instrumentos gravados do banco FluidR3 (licença MIT)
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
As imagens são da Fantasy Flight Games. Não publique o aplicativo em lojas com elas.
