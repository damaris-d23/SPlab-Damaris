package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.NoArgsConstructor;

@Entity
@NoArgsConstructor
public class Menu extends MenuSection {

    public Menu(String name) {
        super(name);
    }
}
