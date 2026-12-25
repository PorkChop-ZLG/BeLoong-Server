// NeoForge 1.21.1, Annihilator Type A 1.2.9.
// A direct ClientHandler::handle method reference links the client handler at
// registration time. A local forwarding method delays linking until receipt.
function initializeCoreMod() {
    var Opcodes = Java.type('org.objectweb.asm.Opcodes');
    var Handle = Java.type('org.objectweb.asm.Handle');
    var MethodNode = Java.type('org.objectweb.asm.tree.MethodNode');
    var ASMAPI = Java.type('net.neoforged.coremod.api.ASMAPI');
    var pkg = 'com/ccx87/annihilator_type_a/network/';
    return {
        'beloong_defer_mechanical_dragon_client_handlers': {
            target: {type: 'CLASS', name: 'com.ccx87.annihilator_type_a.network.ModNetworking'},
            transformer: function (cls) {
                var matches = [];
                for (var i = 0; i < cls.methods.size(); i++) {
                    var method = cls.methods.get(i);
                    if (!method.name.equals('register')) continue;
                    for (var insn = method.instructions.getFirst(); insn != null; insn = insn.getNext()) {
                        if (insn.getOpcode() !== Opcodes.INVOKEDYNAMIC || insn.bsmArgs.length !== 3) continue;
                        var target = insn.bsmArgs[1];
                        var call = insn.getNext();
                        if (!(target instanceof Handle) || target.getTag() !== Opcodes.H_INVOKESTATIC ||
                            !target.getOwner().startsWith(pkg) || !target.getOwner().endsWith('ClientHandler') ||
                            !target.getDesc().startsWith('(L' + pkg) ||
                            !target.getDesc().endsWith('Payload;Lnet/neoforged/neoforge/network/handling/IPayloadContext;)V') ||
                            call == null || call.getOpcode() !== Opcodes.INVOKEVIRTUAL ||
                            !call.owner.equals('net/neoforged/neoforge/network/registration/PayloadRegistrar') ||
                            !call.name.equals('playToClient')) continue;
                        matches.push(insn);
                    }
                }
                if (matches.length !== 12) {
                    ASMAPI.log('ERROR', 'BeLoong: unexpected mechanical dragon network layout, leaving it unchanged');
                    return cls;
                }
                for (var n = 0; n < matches.length; n++) {
                    var site = matches[n];
                    var original = site.bsmArgs[1];
                    var name = 'beloong$clientHandler$' + n;
                    var desc = original.getDesc();
                    var bridge = new MethodNode(Opcodes.ACC_PRIVATE | Opcodes.ACC_STATIC | Opcodes.ACC_SYNTHETIC,
                        name, desc, null, null);
                    bridge.visitCode();
                    bridge.visitVarInsn(Opcodes.ALOAD, 0);
                    bridge.visitVarInsn(Opcodes.ALOAD, 1);
                    bridge.visitMethodInsn(Opcodes.INVOKESTATIC, original.getOwner(), original.getName(), desc, false);
                    bridge.visitInsn(Opcodes.RETURN);
                    bridge.visitMaxs(2, 2);
                    bridge.visitEnd();
                    cls.methods.add(bridge);
                    site.bsmArgs[1] = new Handle(Opcodes.H_INVOKESTATIC, cls.name, name, desc, false);
                }
                ASMAPI.log('INFO', 'BeLoong: deferred 12 mechanical dragon client handlers');
                return cls;
            }
        }
    };
}
