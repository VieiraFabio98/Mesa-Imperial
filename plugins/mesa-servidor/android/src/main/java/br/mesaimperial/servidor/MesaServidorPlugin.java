package br.mesaimperial.servidor;

import android.content.Intent;
import android.net.Uri;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.WindowManager;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "MesaServidor")
public class MesaServidorPlugin extends Plugin {

    private Servidor servidor;
    private String ultimo;

    @Override
    public void load() {
        getActivity().runOnUiThread(() -> getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
    }

    @PluginMethod
    public synchronized void iniciar(PluginCall call) {
        int porta = call.getInt("porta", 8437);
        String codigo = call.getString("codigo", "");
        if (codigo.isEmpty()) {
            call.reject("Falta o código da mesa");
            return;
        }
        try {
            if (servidor != null && (!servidor.ativo() || !servidor.codigo().equals(codigo))) {
                servidor.parar();
                servidor = null;
            }
            if (servidor == null) {
                servidor = new Servidor(porta, codigo, (c) -> getContext().getAssets().open("public/" + c), new Servidor.Ouvinte() {
                    @Override
                    public void pedido(String texto) {
                        notifyListeners("pedido", new JSObject().put("texto", texto));
                    }

                    @Override
                    public void aparelhos(int quantos) {
                        notifyListeners("aparelhos", new JSObject().put("n", quantos));
                    }
                });
                if (ultimo != null) servidor.publicar(ultimo);
            } else {
                servidor.recontar();
            }
            call.resolve(new JSObject().put("porta", porta).put("enderecos", new JSArray(enderecos())));
        } catch (IOException e) {
            call.reject("Não foi possível abrir a mesa na rede: " + e.getMessage());
        }
    }

    @PluginMethod
    public synchronized void publicar(PluginCall call) {
        ultimo = call.getString("texto", "");
        if (servidor != null) servidor.publicar(ultimo);
        call.resolve();
    }

    /** AtomicFile mantém a versão anterior inteira se o tablet desligar no meio da gravação. */
    @PluginMethod
    public synchronized void guardar(PluginCall call) {
        AtomicFile arq = arquivo();
        FileOutputStream out = null;
        try {
            out = arq.startWrite();
            out.write(call.getString("texto", "").getBytes(StandardCharsets.UTF_8));
            arq.finishWrite(out);
            call.resolve();
        } catch (IOException e) {
            if (out != null) arq.failWrite(out);
            call.reject("Não foi possível salvar a partida: " + e.getMessage());
        }
    }

    @PluginMethod
    public synchronized void ler(PluginCall call) {
        JSObject r = new JSObject();
        try {
            r.put("texto", new String(arquivo().readFully(), StandardCharsets.UTF_8));
        } catch (IOException e) {
            r.put("texto", "");
        }
        call.resolve(r);
    }

    @PluginMethod
    public void compartilhar(PluginCall call) {
        String nome = call.getString("nome", "mesa-imperial.json").replaceAll("[^A-Za-z0-9._-]", "");
        String base64 = call.getString("base64"); // imagem do resumo; sem ele, vai o texto da partida
        File f = new File(getContext().getCacheDir(), nome);
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(base64 == null ? call.getString("texto", "").getBytes(StandardCharsets.UTF_8) : Base64.decode(base64, Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException e) {
            call.reject("Não foi possível exportar: " + e.getMessage());
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(base64 == null ? "application/json" : "image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(Intent.createChooser(i, base64 == null ? "Exportar partida" : "Compartilhar resumo"));
        call.resolve();
    }

    @Override
    protected synchronized void handleOnDestroy() {
        if (servidor != null) servidor.parar();
        servidor = null;
    }

    private AtomicFile arquivo() {
        return new AtomicFile(new File(getContext().getFilesDir(), "partida.json"));
    }

    /** Endereços na rede local, com o Wi-Fi e o ponto de acesso do próprio tablet na frente. */
    private static List<String> enderecos() throws SocketException {
        List<String> wifi = new ArrayList<>(), resto = new ArrayList<>();
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!n.isUp() || n.isLoopback() || n.isPointToPoint()) continue;
            boolean w = n.getName().matches("(wlan|swlan|ap|softap).*");
            for (InetAddress a : Collections.list(n.getInetAddresses())) {
                if (a instanceof Inet4Address && a.isSiteLocalAddress()) (w ? wifi : resto).add(a.getHostAddress());
            }
        }
        wifi.addAll(resto);
        return wifi;
    }
}
