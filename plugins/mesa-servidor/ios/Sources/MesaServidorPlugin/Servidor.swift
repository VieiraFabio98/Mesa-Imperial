import Foundation
import Network

/// Servidor HTTP mínimo da mesa. Mesmo protocolo da versão Android (Servidor.java).
/// Tudo roda em uma única fila, então não há acesso simultâneo às variáveis.
final class Servidor {
    private final class Aparelho {
        let conexao: NWConnection
        var recebido = Data()
        var ouvindo = false
        var enviando = false
        var visto = 0
        init(_ c: NWConnection) { conexao = c }
    }

    /// Marca se a tentativa de abrir a porta já teve resposta. Só é usada na fila do servidor.
    private final class Tentativa { var respondida = false }

    private static let maxConexoes = 128
    private static let maxPedido = 32 * 1024
    private static let tipos = [
        "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "jpg": "image/jpeg", "png": "image/png", "woff2": "font/woff2"
    ]

    let codigo: String
    private let porta: UInt16
    private let raiz: URL
    private let pedido: (String) -> Void
    private let mudouAparelhos: (Int) -> Void
    private let fila = DispatchQueue(label: "mesa-servidor")
    private var ouvinte: NWListener?
    private var aparelhos: [ObjectIdentifier: Aparelho] = [:]
    private var estado: String?
    private var versao = 0
    private var pulso: DispatchSourceTimer?
    private var parado = false

    init(porta: UInt16, codigo: String, raiz: URL, pedido: @escaping (String) -> Void, aparelhos: @escaping (Int) -> Void) {
        self.porta = porta
        self.codigo = codigo
        self.raiz = raiz
        self.pedido = pedido
        self.mudouAparelhos = aparelhos
    }

    /// Chama `pronto` uma vez: nil quando a porta abriu, ou o erro depois de algumas tentativas.
    func iniciar(_ pronto: @escaping (Error?) -> Void) {
        fila.async {
            self.abrir(tentativas: 6, pronto)
            let t = DispatchSource.makeTimerSource(queue: self.fila)
            t.schedule(deadline: .now() + 8, repeating: 8)
            t.setEventHandler { [weak self] in
                guard let self else { return }
                for a in self.aparelhos.values where a.ouvindo && !a.enviando { self.enviar(a, ":\n\n") }
            }
            t.resume()
            self.pulso = t
        }
    }

    func publicar(_ texto: String) {
        fila.async {
            self.estado = texto
            self.versao += 1
            for a in self.aparelhos.values { self.atualizar(a) }
        }
    }

    func parar() {
        fila.async {
            self.parado = true
            self.pulso?.cancel()
            self.ouvinte?.cancel()
            for a in self.aparelhos.values { a.conexao.cancel() }
            self.aparelhos.removeAll()
        }
    }

    private func abrir(tentativas: Int, _ pronto: @escaping (Error?) -> Void) {
        if parado { pronto(nil); return }
        let p = NWParameters.tcp
        p.allowLocalEndpointReuse = true
        do {
            let l = try NWListener(using: p, on: NWEndpoint.Port(rawValue: porta)!)
            let tentativa = Tentativa()
            l.newConnectionHandler = { [weak self] c in self?.receber(c) }
            l.stateUpdateHandler = { [weak self, weak l] st in
                guard let self, !tentativa.respondida else { return }
                switch st {
                case .ready:
                    tentativa.respondida = true
                    pronto(nil)
                case .failed(let erro):
                    // Ao voltar do repouso, a porta antiga pode levar um instante para ser liberada
                    tentativa.respondida = true
                    l?.cancel()
                    if tentativas > 1 {
                        self.fila.asyncAfter(deadline: .now() + 0.4) { self.abrir(tentativas: tentativas - 1, pronto) }
                    } else {
                        pronto(erro)
                    }
                default:
                    break
                }
            }
            ouvinte = l
            l.start(queue: fila)
        } catch {
            pronto(error)
        }
    }

    private func receber(_ c: NWConnection) {
        if aparelhos.count >= Servidor.maxConexoes { c.cancel(); return }
        let a = Aparelho(c)
        aparelhos[ObjectIdentifier(a)] = a
        c.stateUpdateHandler = { [weak self, weak a] st in
            guard let self, let a else { return }
            switch st {
            case .failed, .cancelled: self.remover(a)
            default: break
            }
        }
        c.start(queue: fila)
        ler(a)
        fila.asyncAfter(deadline: .now() + 15) { [weak a] in
            if let a, !a.ouvindo { a.conexao.cancel() }
        }
    }

    private func remover(_ a: Aparelho) {
        guard aparelhos.removeValue(forKey: ObjectIdentifier(a)) != nil else { return }
        if a.ouvindo { contar() }
    }

    /// A tela do tablet pode ter sido recarregada: diz de novo a ela quantos aparelhos há.
    func recontar() { fila.async { self.contar() } }

    private func contar() { mudouAparelhos(aparelhos.values.filter { $0.ouvindo }.count) }

    private func ler(_ a: Aparelho) {
        a.conexao.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] dados, _, fim, erro in
            guard let self else { return }
            if let dados, !a.ouvindo { a.recebido.append(dados) }
            if a.ouvindo {
                if fim || erro != nil { a.conexao.cancel() } else { self.ler(a) }
                return
            }
            if a.recebido.count > Servidor.maxPedido { self.responder(a, 413); return }
            if self.tratar(a) { return }
            if fim || erro != nil { a.conexao.cancel() } else { self.ler(a) }
        }
    }

    /// Devolve true quando o pedido já chegou inteiro e foi respondido.
    private func tratar(_ a: Aparelho) -> Bool {
        guard let corte = a.recebido.range(of: Data("\r\n\r\n".utf8)) else { return false }
        let linhas = String(decoding: a.recebido[a.recebido.startIndex..<corte.lowerBound], as: UTF8.self).components(separatedBy: "\r\n")
        let partes = linhas[0].split(separator: " ")
        guard partes.count >= 2 else { responder(a, 400); return true }
        let alvo = partes[1].split(separator: "?", maxSplits: 1).map(String.init)
        let caminho = alvo.first ?? "/"
        let autorizado = alvo.count > 1 && alvo[1].split(separator: "&").contains { $0 == "m=\(codigo)" }

        switch (String(partes[0]), caminho) {
        case ("GET", "/eventos"):
            guard autorizado else { responder(a, 403); return true }
            a.ouvindo = true
            enviar(a, "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\n\r\nretry: 1500\n\n")
            contar()
            ler(a)
        case ("POST", "/acao"):
            guard autorizado else { responder(a, 403); return true }
            let linha = linhas.first { $0.lowercased().hasPrefix("content-length:") }
            guard let n = linha.flatMap({ Int($0.dropFirst(15).trimmingCharacters(in: .whitespaces)) }), n >= 0, n <= 16384 else { responder(a, 413); return true }
            let corpo = a.recebido[corte.upperBound...]
            if corpo.count < n { return false }
            pedido(String(decoding: corpo.prefix(n), as: UTF8.self))
            responder(a, 204)
        case ("GET", _):
            arquivo(a, caminho == "/" ? "/jogador.html" : caminho)
        default:
            responder(a, 405)
        }
        return true
    }

    private func arquivo(_ a: Aparelho, _ caminho: String) {
        let ext = (caminho as NSString).pathExtension.lowercased()
        let valido = caminho.range(of: "^/[A-Za-z0-9_./-]+$", options: .regularExpression) != nil && !caminho.contains("..") && !caminho.contains("//") && caminho != "/index.html"
        guard valido, let tipo = Servidor.tipos[ext], let dados = try? Data(contentsOf: raiz.appendingPathComponent(String(caminho.dropFirst()))) else { responder(a, 404); return }
        responder(a, 200, tipo, dados, guardar: caminho.hasPrefix("/arte/") || caminho.hasPrefix("/fontes/"))
    }

    private func responder(_ a: Aparelho, _ status: Int, _ tipo: String = "text/plain", _ corpo: Data = Data(), guardar: Bool = false) {
        let nomes = [200: "OK", 204: "No Content", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 413: "Payload Too Large"]
        let tamanho = status == 204 ? "" : "\r\nContent-Length: \(corpo.count)"
        var saida = Data("HTTP/1.1 \(status) \(nomes[status] ?? "")\r\nContent-Type: \(tipo)\(tamanho)\r\nCache-Control: \(guardar ? "max-age=86400" : "no-cache")\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n".utf8)
        saida.append(corpo)
        a.conexao.send(content: saida, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in a.conexao.cancel() })
    }

    /// Um envio por vez por aparelho: quem está lento recebe só o estado mais novo quando terminar.
    private func atualizar(_ a: Aparelho) {
        guard a.ouvindo, !a.enviando, a.visto != versao, let estado else { return }
        a.visto = versao
        enviar(a, "data: \(estado)\n\n")
    }

    private func enviar(_ a: Aparelho, _ texto: String) {
        a.enviando = true
        a.conexao.send(content: Data(texto.utf8), completion: .contentProcessed { [weak self] erro in
            a.enviando = false
            if erro != nil { a.conexao.cancel() } else { self?.atualizar(a) }
        })
    }
}
