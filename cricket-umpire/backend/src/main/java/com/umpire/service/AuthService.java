package com.umpire.service;

import com.umpire.entity.User;
import com.umpire.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    // ── REGISTER ───────────────────────────────────────────────
    public String register(String username, String password, String displayName) {

        if (username == null || username.isBlank())
            return "ERROR:Username is required";

        username = username.trim().toLowerCase().replaceAll("\\s+", "");

        if (username.length() < 3)
            return "ERROR:Username must be at least 3 characters";

        if (!username.matches("[a-z0-9_]+"))
            return "ERROR:Username can only contain letters, numbers, underscore";

        if (password == null || password.length() < 6)
            return "ERROR:Password must be at least 6 characters";

        if (userRepository.existsByUsername(username))
            return "ERROR:Username already taken. Choose another.";

        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(password));
        user.setDisplayName(
            (displayName != null && !displayName.isBlank())
                ? displayName.trim()
                : username
        );
        userRepository.save(user);
        log.info("Umpire registered: {}", username);
        return "SUCCESS:" + user.getDisplayName();
    }

    // ── LOGIN ──────────────────────────────────────────────────
    public String login(String username, String password) {

        if (username == null || password == null)
            return "ERROR:Username and password are required";

        username = username.trim().toLowerCase();

        User user = userRepository.findByUsername(username).orElse(null);

        if (user == null)
            return "ERROR:No account found. Please register first.";

        if (!passwordEncoder.matches(password, user.getPassword()))
            return "ERROR:Incorrect password. Please try again.";

        log.info("Umpire logged in: {}", username);
        return "SUCCESS:" + user.getDisplayName();
    }
}
