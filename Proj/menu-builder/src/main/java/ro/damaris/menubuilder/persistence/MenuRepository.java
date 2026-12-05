package ro.damaris.menubuilder.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.damaris.menubuilder.models.Menu;

public interface MenuRepository extends JpaRepository<Menu, Long> {
}
