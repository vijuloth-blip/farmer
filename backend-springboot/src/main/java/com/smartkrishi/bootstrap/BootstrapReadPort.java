package com.smartkrishi.bootstrap;

import com.smartkrishi.model.User;
import java.util.Map;

/** Read-only bootstrap projection for the authenticated portal shell. */
public interface BootstrapReadPort {
    Map<String, Object> load(User user);
}
