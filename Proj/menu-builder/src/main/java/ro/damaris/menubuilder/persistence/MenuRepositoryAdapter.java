package ro.damaris.menubuilder.persistence;

import org.springframework.stereotype.Component;
import ro.damaris.menubuilder.models.Menu;

import java.util.List;
import java.util.Optional;

@Component
public class MenuRepositoryAdapter implements CrudRepositoryAdapter<Menu, Long> {

    private final MenuRepository menuRepository;

    public MenuRepositoryAdapter(MenuRepository menuRepository) {
        this.menuRepository = menuRepository;
    }

    @Override
    public Menu save(Menu entity) {
        return menuRepository.save(entity);
    }

    @Override
    public Optional<Menu> findById(Long id) {
        return menuRepository.findById(id);
    }

    @Override
    public List<Menu> findAll() {
        return menuRepository.findAll();
    }

    @Override
    public void deleteById(Long id) {
        menuRepository.deleteById(id);
    }
}
