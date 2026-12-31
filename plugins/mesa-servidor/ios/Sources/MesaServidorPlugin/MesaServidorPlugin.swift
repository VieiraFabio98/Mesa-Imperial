import Foundation
import UIKit
import Capacitor

@objc(MesaServidorPlugin)
public class MesaServidorPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MesaServidorPlugin"
    public let jsName = "MesaServidor"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "iniciar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "publicar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "guardar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ler", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "compartilhar", returnType: CAPPluginReturnPromise)
    ]

    private let trava = NSLock()
    private var servidor: Servidor?
    private var ultimo: String?
    private var dormiu = false

    override public func load() {
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }
        NotificationCenter.default.addObserver(self, selector: #selector(foiParaFundo), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    /// O iOS derruba as conexões de um aplicativo suspenso; na volta, a porta é aberta de novo.
    @objc private func foiParaFundo() {
        trava.lock()
        dormiu = true
        trava.unlock()
    }

    @objc func iniciar(_ call: CAPPluginCall) {
        let porta = call.getInt("porta") ?? 8437
        guard let codigo = call.getString("codigo"), !codigo.isEmpty, let numero = UInt16(exactly: porta),
              let raiz = Bundle.main.url(forResource: "public", withExtension: nil) else {
            call.reject("Não foi possível abrir a mesa na rede")
            return
        }
        trava.lock()
        defer { trava.unlock() }
        let resposta: [String: Any] = ["porta": porta, "enderecos": MesaServidorPlugin.enderecos()]
        if let s = servidor, !dormiu, s.codigo == codigo { s.recontar(); call.resolve(resposta); return }
        servidor?.parar()
        dormiu = false
        let s = Servidor(porta: numero, codigo: codigo, raiz: raiz,
                         pedido: { [weak self] t in self?.notifyListeners("pedido", data: ["texto": t]) },
                         aparelhos: { [weak self] n in self?.notifyListeners("aparelhos", data: ["n": n]) })
        servidor = s
        if let ultimo { s.publicar(ultimo) }
        s.iniciar { [weak self] erro in
            guard let erro else { call.resolve(resposta); return }
            self?.trava.lock()
            if self?.servidor === s { self?.servidor = nil }
            self?.trava.unlock()
            call.reject("Não foi possível abrir a mesa na rede: \(erro.localizedDescription)")
        }
    }

    @objc func publicar(_ call: CAPPluginCall) {
        let texto = call.getString("texto") ?? ""
        trava.lock()
        ultimo = texto
        servidor?.publicar(texto)
        trava.unlock()
        call.resolve()
    }

    /// A opção .atomic mantém a versão anterior inteira se o tablet desligar no meio da gravação.
    @objc func guardar(_ call: CAPPluginCall) {
        do {
            try FileManager.default.createDirectory(at: MesaServidorPlugin.pasta, withIntermediateDirectories: true)
            try Data((call.getString("texto") ?? "").utf8).write(to: MesaServidorPlugin.pasta.appendingPathComponent("partida.json"), options: .atomic)
            call.resolve()
        } catch {
            call.reject("Não foi possível salvar a partida: \(error.localizedDescription)")
        }
    }

    @objc func ler(_ call: CAPPluginCall) {
        let dados = try? Data(contentsOf: MesaServidorPlugin.pasta.appendingPathComponent("partida.json"))
        call.resolve(["texto": dados.map { String(decoding: $0, as: UTF8.self) } ?? ""])
    }

    @objc func compartilhar(_ call: CAPPluginCall) {
        let nome = (call.getString("nome") ?? "mesa-imperial.json").replacingOccurrences(of: "[^A-Za-z0-9._-]", with: "", options: .regularExpression)
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(nome)
        // base64 é a imagem do resumo; sem ele, vai o texto da partida
        var dados = Data((call.getString("texto") ?? "").utf8)
        if let base64 = call.getString("base64") {
            guard let imagem = Data(base64Encoded: base64) else { call.reject("Imagem inválida"); return }
            dados = imagem
        }
        do { try dados.write(to: url, options: .atomic) } catch {
            call.reject("Não foi possível exportar: \(error.localizedDescription)")
            return
        }
        DispatchQueue.main.async {
            guard let tela = self.bridge?.viewController, let v = tela.view else { call.reject("Tela indisponível"); return }
            let folha = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            folha.popoverPresentationController?.sourceView = v
            folha.popoverPresentationController?.sourceRect = CGRect(x: v.bounds.midX, y: v.bounds.midY, width: 1, height: 1)
            tela.present(folha, animated: true)
            call.resolve()
        }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        servidor?.parar()
    }

    private static var pasta: URL { FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0] }

    /// Endereços na rede local: en* é o Wi-Fi e bridge* é o ponto de acesso do próprio aparelho.
    private static func enderecos() -> [String] {
        var achados: [String] = []
        var lista: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&lista) == 0 else { return [] }
        defer { freeifaddrs(lista) }
        var atual = lista
        while let i = atual {
            defer { atual = i.pointee.ifa_next }
            guard let fim = i.pointee.ifa_addr, fim.pointee.sa_family == UInt8(AF_INET) else { continue }
            let nome = String(cString: i.pointee.ifa_name)
            guard nome.hasPrefix("en") || nome.hasPrefix("bridge") else { continue }
            var texto = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(fim, socklen_t(fim.pointee.sa_len), &texto, socklen_t(texto.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            let ip = String(cString: texto)
            if ip.hasPrefix("169.254.") { continue }
            if nome == "en0" { achados.insert(ip, at: 0) } else { achados.append(ip) }
        }
        return achados
    }
}
