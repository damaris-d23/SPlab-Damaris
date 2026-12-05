package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.NoArgsConstructor;

@Entity
@NoArgsConstructor
public class Category extends MenuSection {

    public Category(String name) {
        super(name);
    }
}
