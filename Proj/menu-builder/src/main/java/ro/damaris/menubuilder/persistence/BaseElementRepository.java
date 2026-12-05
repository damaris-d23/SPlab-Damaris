package ro.damaris.menubuilder.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.damaris.menubuilder.models.BaseElement;

public interface BaseElementRepository extends JpaRepository<BaseElement, Long> {
}
