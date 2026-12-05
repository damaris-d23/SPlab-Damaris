package ro.damaris.menubuilder.persistence;

import java.util.List;
import java.util.Optional;

public interface CrudRepositoryAdapter<T, ID> {

    T save(T entity);

    Optional<T> findById(ID id);

    List<T> findAll();

    void deleteById(ID id);
}
