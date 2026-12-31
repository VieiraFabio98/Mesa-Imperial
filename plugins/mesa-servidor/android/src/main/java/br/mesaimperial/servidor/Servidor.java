package br.mesaimperial.servidor;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Servidor HTTP mínimo da mesa. Não depende do Android, para poder ser testado em um computador.
 * GET /              tela do jogador
 * GET /eventos?m=X   estado da mesa, em fluxo contínuo (Server-Sent Events)
 * POST /acao?m=X     pedido de um jogador; quem decide se vale é a tela do tablet
 */
public class Servidor {

    public interface Arquivos {
        InputStream abrir(String caminho) throws IOException;
    }

    public interface Ouvinte {
        void pedido(String texto);
        void aparelhos(int quantos);
    }

    private static final int MAX_CONEXOES = 128;
    private static final int MAX_CABECALHO = 16 * 1024;
    private static final int MAX_CORPO = 16 * 1024;
    private static final Map<String, String> TIPOS = Map.of(
        "html", "text/html; charset=utf-8",
        "css", "text/css; charset=utf-8",
        "js", "text/javascript; charset=utf-8",
        "jpg", "image/jpeg",
        "png", "image/png",
        "woff2", "font/woff2"
    );

    private final Arquivos arquivos;
    private final Ouvinte ouvinte;
    private final String codigo;
    private final ServerSocket porta;
    private final Set<Socket> abertos = ConcurrentHashMap.newKeySet();
    private final Object trava = new Object();
    private String estado = null;
    private int versao = 0;
    private int aparelhos = 0;
    private volatile boolean rodando = true;

    public Servidor(int numero, String codigo, Arquivos arquivos, Ouvinte ouvinte) throws IOException {
        this.codigo = codigo;
        this.arquivos = arquivos;
        this.ouvinte = ouvinte;
        porta = new ServerSocket();
        porta.setReuseAddress(true);
        porta.bind(new InetSocketAddress(numero));
        Thread t = new Thread(this::aceitar, "mesa-porta");
        t.setDaemon(true);
        t.start();
    }

    public boolean ativo() {
        return rodando && !porta.isClosed();
    }

    public String codigo() {
        return codigo;
    }

    public void publicar(String texto) {
        synchronized (trava) {
            estado = texto;
            versao++;
            trava.notifyAll();
        }
    }

    public void parar() {
        rodando = false;
        fechar(porta);
        for (Socket s : abertos) fechar(s);
        synchronized (trava) {
            trava.notifyAll();
        }
    }

    private void aceitar() {
        while (rodando) {
            try {
                Socket s = porta.accept();
                if (abertos.size() >= MAX_CONEXOES) {
                    fechar(s);
                    continue;
                }
                abertos.add(s);
                Thread t = new Thread(() -> atender(s), "mesa-aparelho");
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                if (porta.isClosed()) break;
            }
        }
        rodando = false;
    }

    private void atender(Socket s) {
        try {
            s.setSoTimeout(10000);
            s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = new BufferedOutputStream(s.getOutputStream());
            String cab = cabecalho(in);
            String[] linhas = cab.split("\r\n");
            String[] pedido = linhas[0].split(" ");
            if (pedido.length < 2) {
                responder(out, 400, "text/plain", new byte[0], false);
                return;
            }
            String alvo = pedido[1];
            int q = alvo.indexOf('?');
            String caminho = q < 0 ? alvo : alvo.substring(0, q);
            boolean autorizado = q >= 0 && temCodigo(alvo.substring(q + 1));
            if (pedido[0].equals("GET") && caminho.equals("/eventos")) {
                if (autorizado) eventos(out);
                else responder(out, 403, "text/plain", new byte[0], false);
            } else if (pedido[0].equals("POST") && caminho.equals("/acao")) {
                int n = tamanho(linhas);
                if (!autorizado) responder(out, 403, "text/plain", new byte[0], false);
                else if (n < 0 || n > MAX_CORPO) responder(out, 413, "text/plain", new byte[0], false);
                else {
                    ouvinte.pedido(new String(ler(in, n), StandardCharsets.UTF_8));
                    responder(out, 204, "text/plain", new byte[0], false);
                }
            } else if (pedido[0].equals("GET")) {
                arquivo(out, caminho.equals("/") ? "/jogador.html" : caminho);
            } else {
                responder(out, 405, "text/plain", new byte[0], false);
            }
        } catch (IOException e) {
            // O aparelho saiu da rede ou fechou a página
        } finally {
            abertos.remove(s);
            fechar(s);
        }
    }

    /** Cada aparelho tem sua linha de execução e recebe só o estado mais novo, então um celular lento não atrasa os outros. */
    private void eventos(OutputStream out) throws IOException {
        out.write(("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\n\r\nretry: 1500\n\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
        contar(1);
        try {
            int visto = 0;
            while (rodando) {
                String texto = null;
                synchronized (trava) {
                    if (versao == visto) trava.wait(8000);
                    if (versao != visto) {
                        texto = estado;
                        visto = versao;
                    }
                }
                out.write((texto == null ? ":\n\n" : "data: " + texto + "\n\n").getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            contar(-1);
        }
    }

    /** A tela do tablet pode ter sido recarregada: diz de novo a ela quantos aparelhos há. */
    public void recontar() {
        contar(0);
    }

    private void contar(int d) {
        // Avisa dentro da trava para as contagens chegarem em ordem
        synchronized (trava) {
            aparelhos += d;
            ouvinte.aparelhos(aparelhos);
        }
    }

    private void arquivo(OutputStream out, String caminho) throws IOException {
        String tipo = TIPOS.get(caminho.substring(caminho.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT));
        boolean valido = tipo != null && caminho.matches("/[A-Za-z0-9_./-]+") && !caminho.contains("..") && !caminho.contains("//") && !caminho.equals("/index.html");
        if (!valido) {
            responder(out, 404, "text/plain", new byte[0], false);
            return;
        }
        byte[] dados;
        try (InputStream in = arquivos.abrir(caminho.substring(1))) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] bloco = new byte[16384];
            for (int n; (n = in.read(bloco)) > 0; ) b.write(bloco, 0, n);
            dados = b.toByteArray();
        } catch (IOException e) {
            responder(out, 404, "text/plain", new byte[0], false);
            return;
        }
        responder(out, 200, tipo, dados, caminho.startsWith("/arte/") || caminho.startsWith("/fontes/"));
    }

    private static void responder(OutputStream out, int status, String tipo, byte[] corpo, boolean guardar) throws IOException {
        String nome = switch (status) {
            case 200 -> "OK";
            case 204 -> "No Content";
            case 403 -> "Forbidden";
            case 404 -> "Not Found";
            case 405 -> "Method Not Allowed";
            case 413 -> "Payload Too Large";
            default -> "Bad Request";
        };
        out.write(
            ("HTTP/1.1 " + status + " " + nome + "\r\nContent-Type: " + tipo + (status == 204 ? "" : "\r\nContent-Length: " + corpo.length) +
                "\r\nCache-Control: " + (guardar ? "max-age=86400" : "no-cache") + "\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8)
        );
        out.write(corpo);
        out.flush();
    }

    private boolean temCodigo(String consulta) {
        for (String p : consulta.split("&")) if (p.equals("m=" + codigo)) return true;
        return false;
    }

    private static int tamanho(String[] linhas) {
        for (String l : linhas) {
            if (l.toLowerCase(Locale.ROOT).startsWith("content-length:")) {
                try {
                    return Integer.parseInt(l.substring(15).trim());
                } catch (NumberFormatException e) {
                    return -1;
                }
            }
        }
        return -1;
    }

    private static String cabecalho(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int fim = 0;
        while (fim < 4) {
            int c = in.read();
            if (c < 0 || b.size() > MAX_CABECALHO) throw new IOException("cabeçalho inválido");
            b.write(c);
            fim = c == (fim % 2 == 0 ? '\r' : '\n') ? fim + 1 : c == '\r' ? 1 : 0;
        }
        return new String(b.toByteArray(), StandardCharsets.ISO_8859_1);
    }

    private static byte[] ler(InputStream in, int n) throws IOException {
        byte[] b = new byte[n];
        for (int i = 0; i < n; ) {
            int k = in.read(b, i, n - i);
            if (k < 0) throw new IOException("corpo incompleto");
            i += k;
        }
        return b;
    }

    private static void fechar(java.io.Closeable c) {
        try {
            c.close();
        } catch (IOException e) {
            // Já estava fechado
        }
    }
}
