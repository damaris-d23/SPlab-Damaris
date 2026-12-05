package ro.damaris.menubuilder.persistence;

import org.springframework.stereotype.Component;
import ro.damaris.menubuilder.models.BaseElement;

import java.util.List;
import java.util.Optional;

@Component
public class BaseElementRepositoryAdapter implements CrudRepositoryAdapter<BaseElement, Long> {

    private final BaseElementRepository baseElementRepository;

    public BaseElementRepositoryAdapter(BaseElementRepository baseElementRepository) {
        this.baseElementRepository = baseElementRepository;
    }

    @Override
    public BaseElement save(BaseElement entity) {
        return baseElementRepository.save(entity);
    }

    @Override
    public Optional<BaseElement> findById(Long id) {
        return baseElementRepository.findById(id);
    }

    @Override
    public List<BaseElement> findAll() {
        return baseElementRepository.findAll();
    }

    @Override
    public void deleteById(Long id) {
        baseElementRepository.deleteById(id);
    }
}
