package com.jameshyatt.beatracer;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;

/** The store build always plays its own copy of the game (the debug build's version can use a dev server) */
final class DevServer {

    private DevServer() {}

    static CapConfig choose(BridgeActivity activity) {
        return null;
    }
}
