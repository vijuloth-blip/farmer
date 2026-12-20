package com.smartkrishi.repository;
import com.smartkrishi.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.Optional;
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByMobileNumber(String mobileNumber);
    Optional<User> findByUsernameCodeIgnoreCase(String usernameCode);
    boolean existsByUsernameCodeIgnoreCase(String usernameCode);
    Page<User> findByRoleIn(Collection<String> roles, Pageable pageable);
    long countByRoleIn(Collection<String> roles);
}
